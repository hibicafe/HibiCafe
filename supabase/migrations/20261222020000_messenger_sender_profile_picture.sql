alter table public.messenger_conversations
  add column if not exists customer_profile_pic text;
