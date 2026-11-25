grant insert on public.property_inquiries to authenticated;

drop policy if exists "Signed-in users can submit property inquiries"
on public.property_inquiries;

create policy "Signed-in users can submit property inquiries"
on public.property_inquiries
for insert
to authenticated
with check (consent is true);
