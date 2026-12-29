create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null check (role in ('customer','owner'))
);
create table public.services (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles on delete cascade,
  shop text not null default '',
  name text not null check (char_length(name) between 1 and 100),
  type text not null check (type in ('repair','wash','programming')),
  city text not null,
  price integer not null check (price >= 0)
);
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services on delete cascade,
  customer uuid not null default auth.uid() references public.profiles on delete cascade,
  customer_name text not null default '',
  label text not null default '',
  car text not null check (char_length(car) between 1 and 100),
  date date not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected'))
);

create function public.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles values (new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'name',''),'User'),80),
    case when new.raw_user_meta_data->>'role' = 'owner' then 'owner' else 'customer' end);
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_user();

-- names are filled by the database so nobody can fake them
create function public.fill_shop() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select name into new.shop from public.profiles where id = new.owner;
  return new;
end $$;
create trigger fill_shop before insert on public.services for each row execute function public.fill_shop();
create function public.fill_booking() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select name into new.customer_name from public.profiles where id = new.customer;
  select name || ' (' || shop || ')' into new.label from public.services where id = new.service_id;
  return new;
end $$;
create trigger fill_booking before insert on public.bookings for each row execute function public.fill_booking();

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;

revoke all on public.profiles, public.services, public.bookings from anon, authenticated;
grant select on public.services to anon, authenticated;
grant select on public.profiles, public.bookings to authenticated;
grant insert, delete on public.services to authenticated;
grant insert on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;

create policy "own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "browse services" on public.services for select using (true);
create policy "owners add" on public.services for insert to authenticated with check (
  owner = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and role = 'owner'));
create policy "owners delete" on public.services for delete to authenticated using (owner = auth.uid());
create policy "see related bookings" on public.bookings for select to authenticated using (
  customer = auth.uid() or exists (select 1 from public.services s where s.id = service_id and s.owner = auth.uid()));
create policy "customers book" on public.bookings for insert to authenticated with check (
  customer = auth.uid() and status = 'pending'
  and exists (select 1 from public.profiles where id = auth.uid() and role = 'customer'));
create policy "owners decide" on public.bookings for update to authenticated using (
  exists (select 1 from public.services s where s.id = service_id and s.owner = auth.uid()));
