-- ROLES ---------------------------------------------------------------
create type public.app_role as enum ('admin','owner','viewer');

create table public.profiles (
  id uuid primary key,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable by authenticated" on public.profiles for select to authenticated using (true);
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- TEAMS ---------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text,
  logo_url text,
  owner_name text,
  owner_user_id uuid,
  color text not null default '#c9a227',
  initial_purse bigint not null default 10000000,
  remaining_purse bigint not null default 10000000,
  max_squad int not null default 8,
  min_squad int not null default 5,
  bidding_enabled boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.teams to anon, authenticated;
grant all on public.teams to service_role;
alter table public.teams enable row level security;
create policy "teams public read" on public.teams for select to anon, authenticated using (true);

-- PLAYERS -------------------------------------------------------------
create table public.players (
  id uuid primary key default gen_random_uuid(),
  player_code text,
  name text not null,
  photo_url text,
  category text not null default 'Assaulter',
  base_price bigint not null default 100000,
  role text,
  batting_style text,
  bowling_style text,
  stats jsonb not null default '{}'::jsonb,
  status text not null default 'AVAILABLE',
  sold_team_id uuid references public.teams(id) on delete set null,
  sold_price bigint,
  auction_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.players to anon, authenticated;
grant all on public.players to service_role;
alter table public.players enable row level security;
create policy "players public read" on public.players for select to anon, authenticated using (true);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  max_per_team int
);
grant select on public.categories to anon, authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "categories public read" on public.categories for select to anon, authenticated using (true);

-- AUCTION STATE -------------------------------------------------------
create table public.auction_state (
  id int primary key default 1,
  tournament_name text not null default 'Kannada Gamers Premier League',
  status text not null default 'IDLE',
  current_player_id uuid references public.players(id) on delete set null,
  current_bid bigint,
  current_bid_team_id uuid references public.teams(id) on delete set null,
  bid_increment bigint not null default 50000,
  timer_seconds int not null default 30,
  timer_ends_at timestamptz,
  bidding_open boolean not null default false,
  auto_extend boolean not null default true,
  last_event text,
  updated_at timestamptz not null default now(),
  constraint singleton check (id = 1)
);
grant select on public.auction_state to anon, authenticated;
grant all on public.auction_state to service_role;
alter table public.auction_state enable row level security;
create policy "auction state public read" on public.auction_state for select to anon, authenticated using (true);
insert into public.auction_state (id) values (1);

-- BIDS ----------------------------------------------------------------
create table public.bids (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  amount bigint not null,
  created_at timestamptz not null default now()
);
grant select on public.bids to anon, authenticated;
grant all on public.bids to service_role;
alter table public.bids enable row level security;
create policy "bids public read" on public.bids for select to anon, authenticated using (true);
create index bids_player_idx on public.bids(player_id, amount desc);

-- RESULTS -------------------------------------------------------------
create table public.auction_results (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  result text not null,
  base_price bigint not null,
  final_price bigint,
  created_at timestamptz not null default now()
);
grant select on public.auction_results to anon, authenticated;
grant all on public.auction_results to service_role;
alter table public.auction_results enable row level security;
create policy "results public read" on public.auction_results for select to anon, authenticated using (true);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "audit readable by admins" on public.audit_logs for select to authenticated using (public.has_role(auth.uid(),'admin'));

-- REALTIME ------------------------------------------------------------
alter table public.auction_state replica identity full;
alter table public.players replica identity full;
alter table public.teams replica identity full;
alter table public.bids replica identity full;
alter table public.auction_results replica identity full;
alter publication supabase_realtime add table public.auction_state;
alter publication supabase_realtime add table public.players;
alter publication supabase_realtime add table public.teams;
alter publication supabase_realtime add table public.bids;
alter publication supabase_realtime add table public.auction_results;

-- SEED ----------------------------------------------------------------
insert into public.categories (name, max_per_team) values
 ('Rusher', null), ('Sniper', null), ('Assaulter', null), ('Support', null), ('IGL', 2), ('All-rounder', null);

insert into public.teams (name, short_name, owner_name, color, initial_purse, remaining_purse, max_squad, min_squad) values
 ('Karunadu Army','KAR','Ravi Kumar','#d4af37',10000000,10000000,8,5),
 ('Karunadu Challengers','KCH','Deepa Shetty','#e63946',10000000,10000000,8,5),
 ('Mysuru Warriors','MYW','Arjun Gowda','#2a9d8f',10000000,10000000,8,5),
 ('Hampi Titans','HAT','Nisha Rao','#8338ec',10000000,10000000,8,5),
 ('Vijayanagara Kings','VJK','Suresh Patil','#f4a261',10000000,10000000,8,5),
 ('Kannada Strikers','KST','Manoj Hegde','#457b9d',10000000,10000000,8,5);

insert into public.players (player_code, name, category, base_price, role, batting_style, bowling_style, stats, auction_order) values
 ('KGPL01','Vikram Shetty','IGL',300000,'Captain / IGL','Right-hand','Off break','{"matches":42,"runs":1180,"wickets":8,"avg":31.2}',1),
 ('KGPL02','Aditya Rao','Sniper',250000,'Opener','Left-hand','None','{"matches":38,"runs":1402,"wickets":0,"avg":38.9}',2),
 ('KGPL03','Praveen Gowda','Rusher',200000,'Finisher','Right-hand','Medium','{"matches":30,"runs":760,"wickets":12,"avg":25.3}',3),
 ('KGPL04','Sandeep Naik','All-rounder',250000,'All-rounder','Right-hand','Leg break','{"matches":45,"runs":900,"wickets":51,"avg":24.1}',4),
 ('KGPL05','Kiran Bhat','Assaulter',150000,'Middle order','Left-hand','None','{"matches":22,"runs":540,"wickets":0,"avg":27.0}',5),
 ('KGPL06','Harish Kumar','Support',100000,'Wicket keeper','Right-hand','None','{"matches":26,"runs":480,"wickets":0,"avg":21.8}',6),
 ('KGPL07','Manoj Reddy','Sniper',200000,'Pace bowler','Right-hand','Fast','{"matches":34,"runs":120,"wickets":47,"avg":8.5}',7),
 ('KGPL08','Nithin Poojary','Rusher',150000,'Top order','Right-hand','None','{"matches":19,"runs":610,"wickets":0,"avg":33.9}',8),
 ('KGPL09','Girish Anand','All-rounder',200000,'All-rounder','Left-hand','Left-arm spin','{"matches":40,"runs":720,"wickets":38,"avg":22.5}',9),
 ('KGPL10','Rakesh Devadiga','Assaulter',150000,'Power hitter','Right-hand','None','{"matches":25,"runs":690,"wickets":2,"avg":29.4}',10),
 ('KGPL11','Sagar Hebbar','Support',100000,'Utility','Right-hand','Medium','{"matches":18,"runs":320,"wickets":9,"avg":19.2}',11),
 ('KGPL12','Chetan Malnad','IGL',300000,'Captain / IGL','Right-hand','Off break','{"matches":50,"runs":1520,"wickets":15,"avg":34.7}',12),
 ('KGPL13','Bharath Sirsi','Sniper',250000,'Pace bowler','Left-hand','Fast medium','{"matches":29,"runs":95,"wickets":41,"avg":7.9}',13),
 ('KGPL14','Yogesh Kodagu','Rusher',150000,'Finisher','Right-hand','None','{"matches":21,"runs":505,"wickets":0,"avg":26.6}',14),
 ('KGPL15','Anil Bijapur','Support',100000,'Keeper batter','Right-hand','None','{"matches":23,"runs":430,"wickets":0,"avg":20.5}',15),
 ('KGPL16','Sunil Tumkur','All-rounder',200000,'All-rounder','Right-hand','Medium fast','{"matches":36,"runs":640,"wickets":33,"avg":21.3}',16);