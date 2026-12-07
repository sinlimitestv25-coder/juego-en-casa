create extension if not exists "pgcrypto";

do $$ begin create type public.family_role as enum ('parent', 'kid'); exception when duplicate_object then null; end $$;
do $$ begin create type public.age_tier as enum ('6_8', '9_11', '12_plus'); exception when duplicate_object then null; end $$;
do $$ begin create type public.mission_category as enum ('home', 'study', 'special'); exception when duplicate_object then null; end $$;
do $$ begin create type public.mission_recurrence as enum ('once', 'daily', 'weekly'); exception when duplicate_object then null; end $$;
do $$ begin create type public.mission_log_status as enum ('pending', 'approved', 'rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type public.reward_status as enum ('requested', 'fulfilled', 'cancelled'); exception when duplicate_object then null; end $$;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  family_name text not null,
  parent_pin_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  display_name text not null,
  role public.family_role not null default 'kid',
  age_tier public.age_tier,
  avatar_config jsonb not null default '{}'::jsonb,
  energy_balance integer not null default 0 check (energy_balance >= 0),
  play_minutes_balance integer not null default 0 check (play_minutes_balance >= 0),
  achievement_points integer not null default 0 check (achievement_points >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  assigned_kid_id uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  category public.mission_category not null,
  recurrence public.mission_recurrence not null default 'daily',
  daily_cap integer not null default 2 check (daily_cap > 0),
  reward_resources jsonb not null default '{"wood": 0, "stone": 0, "fiber": 0}'::jsonb,
  reward_energy integer not null default 0 check (reward_energy >= 0),
  reward_minutes integer not null default 0 check (reward_minutes >= 0),
  reward_points integer not null default 0 check (reward_points >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mission_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  kid_id uuid not null references public.profiles(id) on delete cascade,
  status public.mission_log_status not null default 'pending',
  proof_url text,
  kid_note text,
  parent_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  rewards_granted boolean not null default false
);

create table if not exists public.world_states (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null unique references public.profiles(id) on delete cascade,
  current_zone text not null default 'camp',
  inventory jsonb not null default '{"wood": 15, "stone": 10, "fiber": 5}'::jsonb,
  grid_data jsonb not null default '{"chunks": {}}'::jsonb,
  active_projects jsonb not null default '[]'::jsonb,
  unlocked_items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  description text,
  reward_type text not null default 'real_life',
  points_cost integer not null check (points_cost > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  reward_id uuid not null references public.rewards(id) on delete restrict,
  kid_id uuid not null references public.profiles(id) on delete cascade,
  points_spent integer not null check (points_spent > 0),
  status public.reward_status not null default 'requested',
  requested_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null
);

create index if not exists idx_profiles_family on public.profiles(family_id);
create index if not exists idx_missions_family_active on public.missions(family_id, is_active);
create index if not exists idx_mission_logs_family_status on public.mission_logs(family_id, status, submitted_at desc);
create index if not exists idx_mission_logs_kid_date on public.mission_logs(kid_id, submitted_at desc);
create index if not exists idx_world_states_family on public.world_states(family_id);
create index if not exists idx_redemptions_family_status on public.reward_redemptions(family_id, status);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_families_updated_at on public.families;
create trigger trg_families_updated_at before update on public.families for each row execute function public.set_updated_at();
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_missions_updated_at on public.missions;
create trigger trg_missions_updated_at before update on public.missions for each row execute function public.set_updated_at();
drop trigger if exists trg_world_states_updated_at on public.world_states;
create trigger trg_world_states_updated_at before update on public.world_states for each row execute function public.set_updated_at();

create or replace function public.is_family_owner(target_family_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.families f
    where f.id = target_family_id and f.owner_user_id = auth.uid()
  );
$$;

create or replace function public.approve_mission_log(
  p_log_id uuid,
  p_reviewer_profile_id uuid,
  p_parent_note text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_log public.mission_logs%rowtype;
  v_mission public.missions%rowtype;
  v_wood int;
  v_stone int;
  v_fiber int;
begin
  select * into v_log from public.mission_logs where id = p_log_id for update;
  if not found then raise exception 'Mission log not found'; end if;
  if not public.is_family_owner(v_log.family_id) then raise exception 'Unauthorized'; end if;
  if v_log.rewards_granted then return; end if;

  select * into v_mission from public.missions where id = v_log.mission_id;

  v_wood  := coalesce((v_mission.reward_resources->>'wood')::int, 0);
  v_stone := coalesce((v_mission.reward_resources->>'stone')::int, 0);
  v_fiber := coalesce((v_mission.reward_resources->>'fiber')::int, 0);

  update public.mission_logs
  set status = 'approved', reviewed_at = now(), reviewed_by = p_reviewer_profile_id,
      parent_note = coalesce(p_parent_note, parent_note), rewards_granted = true
  where id = p_log_id;

  update public.profiles
  set energy_balance = energy_balance + v_mission.reward_energy,
      play_minutes_balance = play_minutes_balance + v_mission.reward_minutes,
      achievement_points = achievement_points + v_mission.reward_points
  where id = v_log.kid_id;

  insert into public.world_states (family_id, kid_id, inventory)
  values (v_log.family_id, v_log.kid_id,
          jsonb_build_object('wood', v_wood, 'stone', v_stone, 'fiber', v_fiber))
  on conflict (kid_id) do update
  set inventory = jsonb_build_object(
    'wood',  coalesce((public.world_states.inventory->>'wood')::int, 0)  + v_wood,
    'stone', coalesce((public.world_states.inventory->>'stone')::int, 0) + v_stone,
    'fiber', coalesce((public.world_states.inventory->>'fiber')::int, 0) + v_fiber
  );
end;
$$;

grant execute on function public.approve_mission_log(uuid, uuid, text) to authenticated;

alter table public.families enable row level security;
alter table public.profiles enable row level security;
alter table public.missions enable row level security;
alter table public.mission_logs enable row level security;
alter table public.world_states enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;

drop policy if exists "families_owner_all" on public.families;
create policy "families_owner_all" on public.families for all using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
drop policy if exists "profiles_family_owner_all" on public.profiles;
create policy "profiles_family_owner_all" on public.profiles for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
drop policy if exists "missions_family_owner_all" on public.missions;
create policy "missions_family_owner_all" on public.missions for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
drop policy if exists "mission_logs_family_owner_all" on public.mission_logs;
create policy "mission_logs_family_owner_all" on public.mission_logs for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
drop policy if exists "world_states_family_owner_all" on public.world_states;
create policy "world_states_family_owner_all" on public.world_states for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
drop policy if exists "rewards_family_owner_all" on public.rewards;
create policy "rewards_family_owner_all" on public.rewards for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
drop policy if exists "reward_redemptions_family_owner_all" on public.reward_redemptions;
create policy "reward_redemptions_family_owner_all" on public.reward_redemptions for all using (public.is_family_owner(family_id)) with check (public.is_family_owner(family_id));
