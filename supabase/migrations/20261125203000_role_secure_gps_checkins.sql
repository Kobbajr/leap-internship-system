-- Add placement-linked GPS check-ins and supervisor site visits.
-- Apply after 20261125190000_leap_core_rls.sql.

alter table public.locations
  add column if not exists client_record_id text,
  add column if not exists record_type text not null default 'student_checkin',
  add column if not exists placement_id uuid references public.placements(id),
  add column if not exists student_id uuid references public.profiles(id),
  add column if not exists diary_entry_id uuid references public.daily_diary_entries(id),
  add column if not exists related_record_id text,
  add column if not exists host_organization_id uuid references public.host_organizations(id),
  add column if not exists supervisor_id uuid references public.profiles(id),
  add column if not exists visit_notes text,
  add column if not exists confirmed boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'locations_record_type_check'
      and conrelid = 'public.locations'::regclass
  ) then
    alter table public.locations
      add constraint locations_record_type_check
      check (record_type in ('student_checkin', 'diary', 'supervisor_visit'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'locations_visit_notes_length_check'
      and conrelid = 'public.locations'::regclass
  ) then
    alter table public.locations
      add constraint locations_visit_notes_length_check
      check (visit_notes is null or length(visit_notes) <= 2000);
  end if;
end
$$;

create unique index if not exists locations_client_record_id_unique
  on public.locations (client_record_id) where client_record_id is not null;

create or replace function public.leap_can_manage_placement(target_placement uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.placements p
    join public.profiles coordinator
      on coordinator.id = (select auth.uid())
      and coordinator.role = 'coordinator'
      and coordinator.status = 'active'
    join public.profiles student on student.id = p.student_id
    where p.id = target_placement
      and (
        cardinality(coordinator.access_scope) = 0
        or student.programme = any(coordinator.access_scope)
      )
  )
$$;

revoke execute on function public.leap_can_manage_placement(uuid) from public, anon;
grant execute on function public.leap_can_manage_placement(uuid) to authenticated;

drop policy if exists "location_checkins_visible_to_owner_and_assigned_supervisor" on public.locations;
drop policy if exists "users_create_own_location_checkins" on public.locations;
drop policy if exists "locations_read_by_assigned_placement" on public.locations;
drop policy if exists "locations_create_checkins_for_assigned_placement" on public.locations;

create policy "locations_read_by_assigned_placement"
on public.locations for select to authenticated
using (
  profile_id = (select auth.uid())
  or (
    student_id is not null
    and exists (
      select 1 from public.placements p
      where p.id = locations.placement_id
        and p.student_id = locations.student_id
        and p.supervisor_id = (select auth.uid())
    )
  )
  or (
    record_type = 'supervisor_visit'
    and student_id = (select auth.uid())
    and exists (
      select 1 from public.placements p
      where p.id = locations.placement_id
        and p.student_id = (select auth.uid())
        and p.supervisor_id = locations.supervisor_id
    )
  )
  or public.leap_can_manage_placement(placement_id)
);

create policy "locations_create_checkins_for_assigned_placement"
on public.locations for insert to authenticated
with check (
  profile_id = (select auth.uid())
  and client_record_id is not null
  and demo = false
  and (
    (
      record_type in ('student_checkin', 'diary')
      and public.leap_role() = 'student'
      and student_id = (select auth.uid())
      and placement_id is not null
      and host_organization_id is not null
      and (
        record_type <> 'diary'
        or related_record_id is not null
      )
      and exists (
        select 1 from public.placements p
        where p.id = locations.placement_id
          and p.student_id = (select auth.uid())
          and p.host_id = locations.host_organization_id
          and p.supervisor_id is not distinct from locations.supervisor_id
          and (
            locations.diary_entry_id is null
            or exists (
              select 1 from public.daily_diary_entries d
              where d.id = locations.diary_entry_id
                and d.placement_id = locations.placement_id
                and d.student_id = locations.student_id
            )
          )
      )
    )
    or (
      record_type = 'supervisor_visit'
      and public.leap_role() = 'supervisor'
      and supervisor_id = (select auth.uid())
      and student_id is not null
      and placement_id is not null
      and host_organization_id is not null
      and confirmed = true
      and exists (
        select 1 from public.placements p
        where p.id = locations.placement_id
          and p.student_id = locations.student_id
          and p.supervisor_id = (select auth.uid())
          and p.host_id = locations.host_organization_id
      )
    )
  )
);
