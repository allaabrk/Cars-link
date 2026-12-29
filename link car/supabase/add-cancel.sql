grant delete on public.bookings to authenticated;
create policy "customers cancel" on public.bookings for delete to authenticated using (customer = auth.uid() and status = 'pending');
