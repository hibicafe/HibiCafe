-- Messenger inbox storage. Page credentials remain in Supabase Edge Function secrets only.
create table if not exists public.messenger_conversations (
 id uuid primary key default gen_random_uuid(), customer_psid text not null unique, customer_name text,
 last_message text not null default '', last_message_at timestamptz not null default now(),
 unread_count integer not null default 0 check (unread_count >= 0),
 linked_order_id uuid references public.pos_orders(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists messenger_conversations_last_message_idx on public.messenger_conversations(last_message_at desc);
create table if not exists public.messenger_messages (
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.messenger_conversations(id) on delete cascade,
 meta_message_id text unique, direction text not null check (direction in ('inbound','outbound')),
 message_text text not null default '', message_type text not null default 'text',
 delivery_status text not null default 'sent', sent_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists messenger_messages_conversation_created_idx on public.messenger_messages(conversation_id,created_at asc);
alter table public.messenger_conversations enable row level security;
alter table public.messenger_messages enable row level security;
grant select on public.messenger_conversations,public.messenger_messages to authenticated;
grant update(unread_count) on public.messenger_conversations to authenticated;
drop policy if exists messenger_conversations_read_active on public.messenger_conversations;
create policy messenger_conversations_read_active on public.messenger_conversations for select to authenticated using (exists(select 1 from public.user_profiles p where p.auth_user_id=auth.uid() and p.active=true));
drop policy if exists messenger_conversations_link_order_superuser on public.messenger_conversations;
drop policy if exists messenger_conversations_mark_read on public.messenger_conversations;
create policy messenger_conversations_mark_read on public.messenger_conversations
 for update to authenticated
 using (exists(select 1 from public.user_profiles p where p.auth_user_id=auth.uid() and p.active=true))
 with check (exists(select 1 from public.user_profiles p where p.auth_user_id=auth.uid() and p.active=true));
drop policy if exists messenger_messages_read_active on public.messenger_messages;
create policy messenger_messages_read_active on public.messenger_messages for select to authenticated using (
 exists(select 1 from public.user_profiles p where p.auth_user_id=auth.uid() and p.active=true) and exists(select 1 from public.messenger_conversations c where c.id=conversation_id)
);
do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messenger_conversations') then alter publication supabase_realtime add table public.messenger_conversations; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messenger_messages') then alter publication supabase_realtime add table public.messenger_messages; end if;
end $$;
