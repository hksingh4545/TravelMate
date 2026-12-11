create table public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  email text not null,
  feedback text not null,
  created_at timestamptz not null default now(),
  constraint user_feedback_email_length_check
    check (char_length(btrim(email)) between 3 and 320),
  constraint user_feedback_text_length_check
    check (char_length(btrim(feedback)) between 1 and 2000)
);

alter table public.user_feedback enable row level security;

revoke all privileges on table public.user_feedback
  from public, anon, authenticated;

grant insert (user_id, email, feedback)
  on table public.user_feedback to authenticated;

create policy user_feedback_insert_own
  on public.user_feedback
  for insert
  to authenticated
  with check (user_id = auth.uid());
