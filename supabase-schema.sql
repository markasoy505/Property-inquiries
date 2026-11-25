create table public.property_inquiries (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (char_length(phone) between 1 and 40),
  email text not null check (char_length(email) between 3 and 254),
  preferred_unit text not null check (char_length(preferred_unit) between 1 and 120),
  visit_date date,
  visit_time time,
  preferred_location text check (char_length(preferred_location) between 1 and 160),
  availability text check (availability in ('RFO', 'Pre-selling')),
  consent boolean not null check (consent is true)
);

alter table public.property_inquiries enable row level security;

revoke all on public.property_inquiries from anon, authenticated;
grant insert on public.property_inquiries to anon;
grant insert on public.property_inquiries to authenticated;
grant select on public.property_inquiries to authenticated;
grant delete on public.property_inquiries to authenticated;

create policy "Public can submit property inquiries"
on public.property_inquiries
for insert
to anon
with check (consent is true);

create policy "Signed-in users can submit property inquiries"
on public.property_inquiries
for insert
to authenticated
with check (consent is true);

create policy "Signed-in admins can view property inquiries"
on public.property_inquiries
for select
to authenticated
using (true);

create policy "Signed-in admins can delete property inquiries"
on public.property_inquiries
for delete
to authenticated
using (true);
