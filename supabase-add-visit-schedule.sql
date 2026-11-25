alter table public.property_inquiries
  add column if not exists visit_date date,
  add column if not exists visit_time time;

alter table public.property_inquiries
  alter column preferred_location drop not null,
  alter column availability drop not null;

notify pgrst, 'reload schema';
