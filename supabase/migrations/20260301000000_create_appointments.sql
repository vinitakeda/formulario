-- Appointments are written only by Edge Functions using the service role.
-- The exclusion constraint is the final guard against double booking.

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  service_id text not null,
  service_title text not null,
  format text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  company text,
  message text,
  status text not null default 'pending',
  google_event_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint appointments_service_id_check
    check (service_id in ('diagnostico', 'mentoria')),
  constraint appointments_service_title_check
    check (char_length(btrim(service_title)) between 1 and 120),
  constraint appointments_format_check
    check (format in ('Online (videochamada)', 'Presencial')),
  constraint appointments_status_check
    check (status in ('pending', 'confirmed', 'cancelling', 'cancelled')),
  constraint appointments_time_check
    check (ends_at > starts_at and ends_at - starts_at = interval '60 minutes'),
  constraint appointments_customer_name_check
    check (char_length(btrim(customer_name)) between 2 and 100),
  constraint appointments_customer_email_check
    check (char_length(btrim(customer_email)) between 3 and 120),
  constraint appointments_customer_phone_check
    check (char_length(btrim(customer_phone)) between 8 and 30),
  constraint appointments_company_check
    check (company is null or char_length(company) <= 100),
  constraint appointments_message_check
    check (message is null or char_length(message) <= 1000),
  constraint appointments_google_event_id_check
    check (google_event_id is null or char_length(google_event_id) between 5 and 1024),

  -- tstzrange has built-in GiST support, so no extra extension is required.
  constraint appointments_no_overlap
    exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&)
    where (status in ('pending', 'confirmed', 'cancelling'))
);

create index appointments_user_id_starts_at_idx
  on public.appointments (user_id, starts_at);

create index appointments_starts_at_status_idx
  on public.appointments (starts_at, status);

alter table public.appointments enable row level security;

create policy appointments_select_own
  on public.appointments
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS already denies writes without policies; explicit grants make the intent clear.
revoke all on table public.appointments from anon, authenticated;
grant select on table public.appointments to authenticated;
grant all on table public.appointments to service_role;

create or replace function public.set_appointments_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger appointments_set_updated_at
before update on public.appointments
for each row
execute function public.set_appointments_updated_at();

comment on table public.appointments is
  'Meeting requests. Browser clients can only read their own rows; Edge Functions write with service_role.';