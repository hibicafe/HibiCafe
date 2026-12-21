-- Hibi Cafe POS notification center and ingredient stock alert preferences.
alter table public.inventory_items
  add column if not exists stock_notifications_enabled boolean not null default true;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('orders','inventory','cash','operations','administration','system')),
  event_type text not null,
  title text not null,
  message text not null,
  reference_type text,
  reference_id text,
  event_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_recipients (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_read boolean not null default false,
  read_at timestamptz,
  delivered_at timestamptz not null default now(),
  unique(notification_id,user_id)
);
create index if not exists notification_recipients_user_created_idx
  on public.notification_recipients(user_id,delivered_at desc);
create index if not exists notifications_created_idx on public.notifications(created_at desc);

alter table public.notifications enable row level security;
alter table public.notification_recipients enable row level security;
grant select on public.notifications,public.notification_recipients to authenticated;
grant update(is_read,read_at) on public.notification_recipients to authenticated;

drop policy if exists notifications_read_for_recipient on public.notifications;
create policy notifications_read_for_recipient on public.notifications
  for select to authenticated
  using (exists (
    select 1 from public.notification_recipients nr
    where nr.notification_id=notifications.id and nr.user_id=(select auth.uid())
  ));

drop policy if exists notification_recipients_read_own on public.notification_recipients;
create policy notification_recipients_read_own on public.notification_recipients
  for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists notification_recipients_update_own on public.notification_recipients;
create policy notification_recipients_update_own on public.notification_recipients
  for update to authenticated using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));

create or replace function public.hibi_create_notification(
  p_category text,p_event_type text,p_title text,p_message text,
  p_reference_type text,p_reference_id text,p_event_key text
) returns uuid
language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_id uuid;
begin
  delete from public.notifications where created_at < now()-interval '30 days';
  insert into public.notifications(category,event_type,title,message,reference_type,reference_id,event_key)
  values(p_category,p_event_type,p_title,p_message,p_reference_type,p_reference_id,p_event_key)
  on conflict(event_key) do nothing returning id into v_id;
  if v_id is not null then
    insert into public.notification_recipients(notification_id,user_id)
    select v_id,up.auth_user_id from public.user_profiles up
    where up.active=true and up.auth_user_id is not null
    on conflict(notification_id,user_id) do nothing;
  end if;
  return v_id;
end;
$$;
revoke all on function public.hibi_create_notification(text,text,text,text,text,text,text) from public,anon,authenticated;

create or replace function public.hibi_cleanup_old_notifications()
returns integer language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_deleted integer;
begin
  if auth.uid() is null or not public.hibi_is_active_user() then
    raise exception 'Active authenticated user required';
  end if;
  delete from public.notifications where created_at < now()-interval '30 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke all on function public.hibi_cleanup_old_notifications() from public,anon;
grant execute on function public.hibi_cleanup_old_notifications() to authenticated;

create or replace function public.hibi_inventory_status(p_qty numeric,p_minimum numeric)
returns text language sql immutable set search_path=pg_catalog
as $$
  select case when coalesce(p_qty,0)<=0 then 'out_of_stock'
              when coalesce(p_qty,0)<=coalesce(p_minimum,0) then 'low_stock'
              else 'in_stock' end;
$$;

create or replace function public.hibi_notify_store_inventory_change()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
declare
  v_item public.inventory_items%rowtype;
  v_old_status text;
  v_new_status text;
  v_warehouse numeric:=0;
  v_title text;
  v_message text;
  v_event text;
begin
  select * into v_item from public.inventory_items where id=new.item_id and active=true;
  if not found or not v_item.stock_notifications_enabled then return new; end if;
  if tg_op='INSERT' then v_old_status:='unknown';
  else v_old_status:=public.hibi_inventory_status(old.quantity_on_hand,v_item.minimum_stock*v_item.purchase_conversion_to_base); end if;
  v_new_status:=public.hibi_inventory_status(new.quantity_on_hand,v_item.minimum_stock*v_item.purchase_conversion_to_base);
  if v_new_status=v_old_status or v_new_status='in_stock' then return new; end if;
  select coalesce(quantity_on_hand,0) into v_warehouse from public.warehouse_inventory_balances where item_id=new.item_id;
  v_warehouse:=coalesce(v_warehouse,0);
  if v_new_status='out_of_stock' then
    v_event:='ingredient_out_of_stock';v_title:=v_item.name||' is out of stock';
  else
    v_event:='ingredient_low_stock';v_title:=v_item.name||' is running low';
  end if;
  if v_warehouse>0 then
    v_message:='Store: '||trim(to_char(new.quantity_on_hand/nullif(v_item.purchase_conversion_to_base,0),'FM999,999,990.999'))||' '||v_item.purchase_unit||
      '. Warehouse stock is available ('||trim(to_char(v_warehouse/nullif(v_item.purchase_conversion_to_base,0),'FM999,999,990.999'))||' '||v_item.purchase_unit||'). Get from Warehouse.';
  else
    v_message:='Store stock: '||trim(to_char(new.quantity_on_hand/nullif(v_item.purchase_conversion_to_base,0),'FM999,999,990.999'))||' '||v_item.purchase_unit||
      '. No warehouse stock available. Needs replenishment.';
  end if;
  perform public.hibi_create_notification('inventory',v_event,v_title,v_message,'inventory_item',new.item_id::text,
    v_event||':'||new.item_id::text||':'||v_new_status||':'||new.updated_at::text);
  return new;
end;
$$;
drop trigger if exists hibi_notify_store_inventory_change on public.inventory_balances;
create trigger hibi_notify_store_inventory_change after insert or update of quantity_on_hand on public.inventory_balances
for each row execute function public.hibi_notify_store_inventory_change();

create or replace function public.hibi_notify_warehouse_available()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_item public.inventory_items%rowtype;v_store numeric:=0;v_status text;
begin
  if coalesce(new.quantity_on_hand,0)<=0 then return new; end if;
  if tg_op='UPDATE' and coalesce(old.quantity_on_hand,0)>0 then return new; end if;
  select * into v_item from public.inventory_items where id=new.item_id and active=true and stock_notifications_enabled=true;
  if not found then return new; end if;
  select coalesce(quantity_on_hand,0) into v_store from public.inventory_balances where item_id=new.item_id;
  v_store:=coalesce(v_store,0);
  v_status:=public.hibi_inventory_status(v_store,v_item.minimum_stock*v_item.purchase_conversion_to_base);
  if v_status='in_stock' then return new; end if;
  perform public.hibi_create_notification('inventory','warehouse_stock_available',
    v_item.name||' — Get from Warehouse',
    'Store: '||trim(to_char(v_store/nullif(v_item.purchase_conversion_to_base,0),'FM999,999,990.999'))||' '||v_item.purchase_unit||
    '. Warehouse: '||trim(to_char(new.quantity_on_hand/nullif(v_item.purchase_conversion_to_base,0),'FM999,999,990.999'))||' '||v_item.purchase_unit||
    '. Transfer manually using Warehouse stock actions.',
    'inventory_item',new.item_id::text,'warehouse_available:'||new.item_id::text||':'||new.updated_at::text);
  return new;
end;
$$;
drop trigger if exists hibi_notify_warehouse_available on public.warehouse_inventory_balances;
create trigger hibi_notify_warehouse_available after insert or update of quantity_on_hand on public.warehouse_inventory_balances
for each row execute function public.hibi_notify_warehouse_available();

create or replace function public.hibi_notify_order_events()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_code text;v_title text;v_message text;v_event text;
begin
  v_code:=coalesce(new.order_code,'HIBI-'||new.order_number::text);
  if tg_op='INSERT' and (lower(coalesce(new.source,'')) in ('online','grabfood')) then
    v_event:='new_order';v_title:='New '||coalesce(new.source,'online')||' order · '||v_code;
    v_message:='A new order has been received. Status: '||coalesce(new.status,'New')||'.';
  elsif tg_op='UPDATE' and old.status is distinct from new.status and lower(coalesce(new.status,''))='cancelled' then
    v_event:='order_cancelled';v_title:='Order cancelled · '||v_code;v_message:='The order has been cancelled.';
  else return new; end if;
  perform public.hibi_create_notification('orders',v_event,v_title,v_message,'order',new.id::text,v_event||':'||new.id::text||':'||coalesce(new.status,''));
  return new;
end;
$$;
drop trigger if exists hibi_notify_order_events on public.pos_orders;
create trigger hibi_notify_order_events after insert or update of status on public.pos_orders
for each row execute function public.hibi_notify_order_events();

create or replace function public.hibi_notify_refund_event()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_code text;
begin
  if new.voided_at is not null then return new; end if;
  select coalesce(order_code,'HIBI-'||order_number::text) into v_code from public.pos_orders where id=new.order_id;
  perform public.hibi_create_notification('orders','refund_recorded','Refund recorded · '||coalesce(v_code,'Order'),
    'A refund of ₱'||trim(to_char(new.amount,'FM999,999,990.00'))||' was recorded.',
    'order',new.order_id::text,'refund:'||new.id::text);
  return new;
end;
$$;
drop trigger if exists hibi_notify_refund_event on public.pos_refunds;
create trigger hibi_notify_refund_event after insert on public.pos_refunds
for each row execute function public.hibi_notify_refund_event();

create or replace function public.hibi_notify_shift_events()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
begin
  if tg_op='INSERT' then
    perform public.hibi_create_notification('cash','shift_opened','Cash shift opened',
      coalesce(new.shift_name,'Shift')||' opened by '||coalesce(new.opened_by,'staff')||'.',
      'cash_shift',new.id,'shift_opened:'||new.id);
  elsif old.status is distinct from new.status and lower(coalesce(new.status,''))='closed' then
    perform public.hibi_create_notification('cash','shift_closed','Cash shift closed',
      coalesce(new.shift_name,'Shift')||' closed by '||coalesce(new.closed_by,'staff')||'.',
      'cash_shift',new.id,'shift_closed:'||new.id);
    if coalesce(new.variance,0)<>0 then
      perform public.hibi_create_notification('cash','cash_variance','Cash variance detected',
        'Shift '||coalesce(new.shift_name,'')||' has a variance of ₱'||trim(to_char(new.variance,'FM999,999,990.00'))||'.',
        'cash_shift',new.id,'cash_variance:'||new.id||':'||new.updated_at::text);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists hibi_notify_shift_events on public.cash_shifts;
create trigger hibi_notify_shift_events after insert or update of status on public.cash_shifts
for each row execute function public.hibi_notify_shift_events();

create or replace function public.hibi_notify_reconciliation_event()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
begin
  if tg_op='INSERT' then
    perform public.hibi_create_notification('cash','reconciliation_submitted','Daily reconciliation submitted',
      'Reconciliation for '||new.business_date::text||' was submitted by '||coalesce(new.reconciled_by,'staff')||'.',
      'reconciliation',new.business_date::text,'reconciliation_submitted:'||new.business_date::text);
  elsif old.locked is distinct from new.locked and new.locked=false then
    perform public.hibi_create_notification('cash','reconciliation_reopened','Reconciliation reopened',
      'Reconciliation for '||new.business_date::text||' was reopened.',
      'reconciliation',new.business_date::text,'reconciliation_reopened:'||new.business_date::text||':'||new.updated_at::text);
  end if;
  return new;
end;
$$;
drop trigger if exists hibi_notify_reconciliation_event on public.eod_reconciliations;
create trigger hibi_notify_reconciliation_event after insert or update of locked on public.eod_reconciliations
for each row execute function public.hibi_notify_reconciliation_event();

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notification_recipients') then
    alter publication supabase_realtime add table public.notification_recipients;
  end if;
end $$;
