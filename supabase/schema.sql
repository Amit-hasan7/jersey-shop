-- Supabase SQL Editor-এ পুরোটা run করুন
create table profiles(id uuid primary key references auth.users on delete cascade,
  full_name text, phone text, is_admin boolean default false);
create table products(id bigint generated always as identity primary key,
  name text not null, category text not null, price int not null check(price>=0),
  image_url text, sizes text[] default '{S,M,L,XL}', colors text[] default '{}',
  stock int default 0, active boolean default true, created_at timestamptz default now());
create table orders(id bigint generated always as identity primary key,
  user_id uuid references auth.users, items jsonb not null, total int not null,
  name text not null, phone text not null, address text not null,
  payment_method text not null check(payment_method in ('cod','bkash')),
  bkash_trx_id text, payment_status text default 'pending',
  status text default 'pending' check(status in ('pending','confirmed','shipped','delivered','cancelled')),
  created_at timestamptz default now());

create function is_admin() returns boolean language sql security definer as
$$ select coalesce((select is_admin from profiles where id=auth.uid()),false) $$;

create function handle_new_user() returns trigger language plpgsql security definer as
$$ begin insert into profiles(id,full_name,phone) values(new.id,new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'phone'); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

alter table profiles enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
create policy "own profile" on profiles for select using (id=auth.uid() or is_admin());
create policy "see active products" on products for select using (active or is_admin());
create policy "admin writes products" on products for all using (is_admin()) with check (is_admin());
create policy "customer places order" on orders for insert with check (user_id=auth.uid());
create policy "customer sees own orders" on orders for select using (user_id=auth.uid() or is_admin());
create policy "admin updates orders" on orders for update using (is_admin());

insert into storage.buckets(id,name,public) values('products','products',true);
create policy "public read images" on storage.objects for select using (bucket_id='products');
create policy "admin upload images" on storage.objects for insert with check (bucket_id='products' and is_admin());
-- নিজেকে admin বানাতে (signup-এর পরে): update profiles set is_admin=true where id=(select id from auth.users where email='YOUR@EMAIL');
