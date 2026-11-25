grant delete on public.property_inquiries to authenticated;

drop policy if exists "Signed-in admins can delete property inquiries"
on public.property_inquiries;

create policy "Signed-in admins can delete property inquiries"
on public.property_inquiries
for delete
to authenticated
using (true);
