-- Keep Notification Center focused on events that require attention:
-- customer-placed online orders, inbound Messenger messages, and stock alerts.
drop trigger if exists hibi_notify_refund_event on public.pos_refunds;
drop trigger if exists hibi_notify_shift_events on public.cash_shifts;
drop trigger if exists hibi_notify_reconciliation_event on public.eod_reconciliations;

create or replace function public.hibi_notify_order_events()
returns trigger language plpgsql security definer set search_path=pg_catalog,public
as $$
declare v_code text;
begin
  -- Only customer-submitted online orders should alert staff.
  -- Walk-in and staff-entered GrabFood orders are created by the team itself.
  if tg_op <> 'INSERT' or lower(coalesce(new.source,'')) <> 'online' then
    return new;
  end if;
  v_code:=coalesce(new.order_code,'HIBI-'||new.order_number::text);
  perform public.hibi_create_notification(
    'orders','new_order','New online order · '||v_code,
    'A customer placed a new online order. Status: '||coalesce(new.status,'New')||'.',
    'order',new.id::text,'new_order:'||new.id::text
  );
  return new;
end;
$$;
drop trigger if exists hibi_notify_order_events on public.pos_orders;
create trigger hibi_notify_order_events after insert on public.pos_orders
for each row execute function public.hibi_notify_order_events();
