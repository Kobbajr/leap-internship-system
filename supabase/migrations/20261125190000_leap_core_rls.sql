-- LEAP core records and least-privilege policies.
-- Run in the Supabase SQL editor or with the Supabase CLI after reviewing the project.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'student'
    check (role in ('student', 'coordinator', 'supervisor', 'host', 'lecturer')),
  display_name text not null,
  status text not null default 'active'
    check (status in ('invited', 'active', 'disabled')),
  staff_id text,
  phone text,
  faculty text,
  department text,
  faculty_department text,
  job_title text,
  access_scope text[] not null default '{}',
  supervised_programmes text[] not null default '{}',
  student_number text,
  programme text,
  internship_type text check (internship_type in ('Diploma', 'Degree')),
  semester smallint,
  fees_cleared boolean not null default false,
  credits_earned integer not null default 0 check (credits_earned >= 0),
  academic_issues boolean not null default false,
  grade_eligible boolean not null default true,
  host_org_id uuid,
  created_at timestamptz not null default now(),
  check (
    role <> 'student' or
    (student_number is not null
      and internship_type is not null
      and semester is not null
      and student_number ~ '^90500[0-9]{4}$' and
      ((internship_type = 'Diploma' and semester = 4) or
       (internship_type = 'Degree' and semester in (6, 8))))
  ),
  check (role not in ('coordinator', 'supervisor', 'lecturer') or staff_id is not null),
  check (role <> 'host' or host_org_id is not null)
);

create unique index if not exists profiles_email_lower_unique on public.profiles (lower(email));
create unique index if not exists profiles_staff_id_lower_unique
  on public.profiles (lower(staff_id)) where staff_id is not null;

create table if not exists public.host_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sector text not null,
  email text not null,
  phone text not null,
  address text not null,
  business_registration_number text,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create unique index if not exists host_organizations_name_lower_unique
  on public.host_organizations (lower(name));
create unique index if not exists host_organizations_email_lower_unique
  on public.host_organizations (lower(email));
alter table public.profiles
  add constraint profiles_host_organization_fk
  foreign key (host_org_id) references public.host_organizations(id);

create table if not exists public.leap_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('coordinator', 'supervisor', 'host', 'lecturer')),
  invited_by uuid not null references public.profiles(id),
  details jsonb not null default '{}'::jsonb,
  host_organization_id uuid references public.host_organizations(id),
  auth_user_id uuid unique references auth.users(id),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'accepted', 'revoked')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index if not exists leap_invitations_pending_email_unique
  on public.leap_invitations (lower(email)) where status in ('pending', 'sent');
create unique index if not exists leap_invitations_pending_staff_id_unique
  on public.leap_invitations (lower(details ->> 'staffId'))
  where status in ('pending', 'sent')
    and nullif(trim(details ->> 'staffId'), '') is not null;

create table if not exists public.leap_settings (
  singleton boolean primary key default true check (singleton),
  minimum_credits integer not null default 60 check (minimum_credits >= 0),
  fees_required boolean not null default true,
  block_existing_placement boolean not null default true
);
insert into public.leap_settings (singleton)
values (true)
on conflict (singleton) do nothing;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id),
  status text not null default 'submitted'
    check (status in ('submitted', 'approved', 'returned', 'declined')),
  preferred_sector text,
  preferred_host_id uuid references public.host_organizations(id),
  statement text not null,
  supporting_files jsonb not null default '[]'::jsonb,
  eligibility_snapshot jsonb not null default '{}'::jsonb,
  coordinator_response text,
  created_at timestamptz not null default now()
);

create table if not exists public.placements (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications(id),
  student_id uuid not null references public.profiles(id),
  host_id uuid not null references public.host_organizations(id),
  supervisor_id uuid references public.profiles(id),
  lecturer_id uuid references public.profiles(id),
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'declined', 'active', 'completed')),
  start_date date not null,
  end_date date not null,
  host_response text,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);

create table if not exists public.daily_diary_entries (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  activity_date date not null,
  activity text not null check (length(trim(activity)) >= 20),
  skills text,
  hours numeric(4,1) not null check (hours > 0 and hours <= 16),
  status text not null default 'pending' check (status in ('pending', 'approved', 'returned')),
  supervisor_response text,
  created_at timestamptz not null default now(),
  check (activity_date <= current_date)
);

create table if not exists public.internship_reports (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  storage_path text not null,
  filename text not null,
  host_response text,
  uploaded_at timestamptz not null default now(),
  unique (placement_id)
);

create table if not exists public.host_report_responses (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.internship_reports(id) on delete cascade,
  host_id uuid not null references public.profiles(id),
  response text not null check (length(trim(response)) between 3 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  component text not null
    check (component in ('LOGBOOK', 'FORM_D', 'SELF_EVAL', 'REPORT', 'CAREER_FAIR')),
  mark numeric(5,2) not null check (mark >= 0 and mark <= 100),
  feedback text,
  assessed_by uuid not null references public.profiles(id),
  assessed_at timestamptz not null default now(),
  unique (placement_id, component)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy double precision check (accuracy is null or accuracy >= 0),
  demo boolean not null default false,
  captured_at timestamptz not null default now()
);

create or replace function public.leap_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role
  from public.profiles
  where id = (select auth.uid()) and status = 'active'
$$;

create or replace function public.leap_is_assigned_supervisor(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.placements p
    where p.student_id = target_student and p.supervisor_id = (select auth.uid())
  )
$$;

create or replace function public.leap_is_assigned_host(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.placements p
    join public.profiles host_user
      on host_user.id = (select auth.uid())
      and host_user.host_org_id = p.host_id
      and host_user.role = 'host'
      and host_user.status = 'active'
    where p.student_id = target_student
  )
$$;

create or replace function public.leap_is_assigned_lecturer(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.placements p
    where p.student_id = target_student and p.lecturer_id = (select auth.uid())
  )
$$;

create or replace function public.leap_profile_for_work(target_profile uuid)
returns table (id uuid, role text, display_name text, programme text, semester smallint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.role, p.display_name, p.programme, p.semester
  from public.profiles p
  where p.id = target_profile
    and (
      p.id = (select auth.uid())
      or public.leap_role() = 'coordinator'
      or (
        p.role = 'student'
        and p.status = 'active'
        and (
          public.leap_is_assigned_supervisor(p.id)
          or public.leap_is_assigned_host(p.id)
        )
      )
    )
$$;

create or replace function public.leap_can_submit_application()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    cross join public.leap_settings s
    where p.id = (select auth.uid())
      and p.role = 'student'
      and p.status = 'active'
      and p.credits_earned >= s.minimum_credits
      and (not s.fees_required or p.fees_cleared)
      and not p.academic_issues
      and p.grade_eligible
      and (
        (p.internship_type = 'Diploma' and p.semester = 4)
        or (p.internship_type = 'Degree' and p.semester in (6, 8))
      )
      and (
        not s.block_existing_placement
        or not exists (
          select 1 from public.placements placement
          where placement.student_id = p.id
            and placement.status in ('requested', 'confirmed', 'active')
        )
      )
  )
$$;

create or replace function public.leap_can_message(target_recipient uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case public.leap_role()
    when 'student' then exists (
      select 1 from public.profiles r
      where r.id = target_recipient and r.role = 'coordinator'
    ) or exists (
      select 1 from public.placements p
      where p.student_id = (select auth.uid()) and p.supervisor_id = target_recipient
    )
    when 'coordinator' then exists (
      select 1 from public.profiles r
      where r.id = target_recipient and r.role in ('student', 'coordinator', 'supervisor')
    )
    when 'supervisor' then exists (
      select 1 from public.profiles r
      where r.id = target_recipient and r.role in ('coordinator', 'supervisor')
    ) or public.leap_is_assigned_supervisor(target_recipient)
    when 'lecturer' then exists (
      select 1 from public.profiles r
      where r.id = target_recipient and r.role in ('coordinator', 'supervisor', 'lecturer')
    )
    when 'host' then exists (
      select 1 from public.profiles r
      where r.id = target_recipient and r.role = 'coordinator'
    ) or public.leap_is_assigned_host(target_recipient)
    else false
  end
$$;

create or replace function public.leap_create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invite public.leap_invitations%rowtype;
  invite_key text;
  profile_name text;
  profile_type text;
  profile_semester smallint;
begin
  invite_key := new.raw_user_meta_data ->> 'leap_invitation_id';
  if invite_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into invite
    from public.leap_invitations
    where id = invite_key::uuid
      and lower(email) = lower(new.email)
      and status = 'pending'
    for update;
  end if;

  if found then
    insert into public.profiles (
      id, email, role, display_name, status, staff_id, phone, faculty,
      department, faculty_department, job_title, access_scope,
      supervised_programmes, host_org_id
    ) values (
      new.id,
      lower(new.email),
      invite.role,
      invite.details ->> 'name',
      'invited',
      nullif(invite.details ->> 'staffId', ''),
      nullif(invite.details ->> 'phone', ''),
      nullif(invite.details ->> 'faculty', ''),
      nullif(invite.details ->> 'department', ''),
      nullif(invite.details ->> 'facultyDepartment', ''),
      nullif(invite.details ->> 'jobTitle', ''),
      coalesce(array(select jsonb_array_elements_text(invite.details -> 'accessScope')), '{}'),
      coalesce(array(select jsonb_array_elements_text(invite.details -> 'programmes')), '{}'),
      invite.host_organization_id
    );
    update public.leap_invitations
    set auth_user_id = new.id, status = 'sent'
    where id = invite.id;
    return new;
  end if;

  profile_name := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');
  profile_type := new.raw_user_meta_data ->> 'internship_type';
  profile_semester := nullif(new.raw_user_meta_data ->> 'semester', '')::smallint;
  insert into public.profiles (
    id, email, role, display_name, student_number, programme, internship_type, semester
  ) values (
    new.id,
    lower(new.email),
    'student',
    coalesce(profile_name, split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'student_number',
    new.raw_user_meta_data ->> 'programme',
    profile_type,
    profile_semester
  );
  return new;
end
$$;

create or replace function public.leap_mark_invitation_accepted()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.confirmed_at is null and new.confirmed_at is not null then
    update public.leap_invitations
    set status = 'accepted', accepted_at = now()
    where auth_user_id = new.id and status = 'sent';
  end if;
  return new;
end
$$;

create or replace function public.leap_set_account_status(
  target_profile uuid,
  new_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_role text;
  current_status text;
begin
  if public.leap_role() is distinct from 'coordinator'
    or new_status is null
    or new_status not in ('active', 'disabled')
    or (target_profile = (select auth.uid()) and new_status = 'disabled')
  then
    raise exception 'Not authorized to change this account status';
  end if;

  select role, status into target_role, current_status
  from public.profiles where id = target_profile for update;
  if target_role is null or target_role = 'student' then
    raise exception 'Staff account not found';
  end if;

  if new_status = 'active'
    and current_status = 'invited'
    and not exists (
      select 1 from public.leap_invitations i
      where i.auth_user_id = target_profile and i.status = 'accepted'
    )
  then
    raise exception 'The invitee must accept the invitation before activation';
  end if;

  update public.profiles set status = new_status where id = target_profile;
end
$$;

create or replace function public.leap_update_staff_profile(
  target_profile uuid,
  staff_details jsonb,
  new_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_role text;
  current_status text;
  next_status text := coalesce(new_status, '');
  phone_value text;
  staff_value text;
  faculty_value text;
  department_value text;
  faculty_department_value text;
  title_value text;
begin
  if public.leap_role() is distinct from 'coordinator'
    or jsonb_typeof(staff_details) is distinct from 'object'
  then
    raise exception 'Not authorized to update this staff account';
  end if;

  select role, status into target_role, current_status
  from public.profiles where id = target_profile for update;
  if target_role is null or target_role = 'student' then
    raise exception 'Staff account not found';
  end if;

  phone_value := trim(coalesce(staff_details ->> 'phone', ''));
  staff_value := nullif(trim(coalesce(staff_details ->> 'staffId', '')), '');
  faculty_value := nullif(trim(coalesce(staff_details ->> 'faculty', '')), '');
  department_value := nullif(trim(coalesce(staff_details ->> 'department', '')), '');
  faculty_department_value := nullif(trim(coalesce(staff_details ->> 'facultyDepartment', '')), '');
  title_value := nullif(trim(coalesce(staff_details ->> 'jobTitle', '')), '');

  if nullif(trim(coalesce(staff_details ->> 'name', '')), '') is null
    or phone_value !~ '^\+?[0-9][0-9\s().-]*$'
    or length(regexp_replace(phone_value, '[^0-9]', '', 'g')) not between 7 and 15
    or title_value is null
    or (target_role in ('coordinator', 'supervisor', 'lecturer') and staff_value is null)
    or (target_role = 'coordinator' and faculty_department_value is null)
    or (target_role in ('supervisor', 'lecturer')
      and (faculty_value is null or department_value is null
        or jsonb_typeof(staff_details -> 'programmes') is distinct from 'array'
        or coalesce(jsonb_array_length(case
          when jsonb_typeof(staff_details -> 'programmes') = 'array'
            then staff_details -> 'programmes'
          else '[]'::jsonb
        end), 0) = 0))
  then
    raise exception 'Required staff details are missing or invalid';
  end if;

  if next_status not in ('invited', 'active', 'disabled')
    or (next_status = 'invited' and current_status <> 'invited')
    or (target_profile = (select auth.uid()) and next_status = 'disabled')
  then
    raise exception 'Not authorized to change this account status';
  end if;
  if next_status = 'active'
    and current_status = 'invited'
    and not exists (
      select 1 from public.leap_invitations i
      where i.auth_user_id = target_profile and i.status = 'accepted'
    )
  then
    raise exception 'The invitee must accept the invitation before activation';
  end if;

  update public.profiles
  set display_name = trim(staff_details ->> 'name'),
      phone = phone_value,
      staff_id = staff_value,
      faculty = faculty_value,
      department = department_value,
      faculty_department = faculty_department_value,
      job_title = title_value,
      access_scope = coalesce(array(select jsonb_array_elements_text(staff_details -> 'accessScope')), '{}'),
      supervised_programmes = coalesce(array(select jsonb_array_elements_text(staff_details -> 'programmes')), '{}'),
      status = next_status
  where id = target_profile;
end
$$;

create or replace function public.leap_review_diary_entry(
  target_entry uuid,
  new_status text,
  response_text text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.leap_role() <> 'supervisor'
    or new_status not in ('approved', 'returned')
    or (new_status = 'returned' and length(trim(coalesce(response_text, ''))) < 1)
  then
    raise exception 'Not authorized to review this diary entry';
  end if;

  update public.daily_diary_entries e
  set status = new_status, supervisor_response = nullif(trim(response_text), '')
  where e.id = target_entry
    and e.status = 'pending'
    and public.leap_is_assigned_supervisor(e.student_id);
  if not found then
    raise exception 'Diary entry not found or not assigned to this supervisor';
  end if;
end
$$;

create or replace function public.leap_respond_to_placement(
  target_placement uuid,
  response_status text,
  response_text text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.leap_role() <> 'host' or response_status not in ('confirmed', 'declined') then
    raise exception 'Not authorized to respond to this placement';
  end if;

  update public.placements p
  set status = response_status, host_response = nullif(trim(response_text), '')
  where p.id = target_placement
    and exists (
      select 1 from public.profiles host_user
      where host_user.id = (select auth.uid())
        and host_user.host_org_id = p.host_id
        and host_user.role = 'host'
        and host_user.status = 'active'
    )
    and p.status = 'requested';
  if not found then
    raise exception 'Placement request not found or not assigned to this host';
  end if;
end
$$;

drop trigger if exists leap_auth_user_profile on auth.users;
create trigger leap_auth_user_profile
  after insert on auth.users
  for each row execute procedure public.leap_create_student_profile();
drop trigger if exists leap_auth_invitation_accepted on auth.users;
create trigger leap_auth_invitation_accepted
  after update of confirmed_at on auth.users
  for each row execute procedure public.leap_mark_invitation_accepted();
revoke execute on function public.leap_create_student_profile() from public, anon, authenticated;
revoke execute on function public.leap_mark_invitation_accepted() from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.host_organizations enable row level security;
alter table public.leap_invitations enable row level security;
alter table public.leap_settings enable row level security;
alter table public.applications enable row level security;
alter table public.placements enable row level security;
alter table public.daily_diary_entries enable row level security;
alter table public.internship_reports enable row level security;
alter table public.host_report_responses enable row level security;
alter table public.assessments enable row level security;
alter table public.messages enable row level security;
alter table public.locations enable row level security;

revoke all on public.profiles, public.host_organizations, public.leap_invitations, public.applications, public.placements,
  public.daily_diary_entries, public.internship_reports, public.host_report_responses, public.assessments,
  public.messages, public.locations from public, anon, authenticated;
revoke all on public.leap_settings from public, anon, authenticated;
grant select, update on public.leap_settings to authenticated;
grant select (id, role) on public.profiles to authenticated;
grant select, insert, update on public.host_organizations to authenticated;
grant select, insert, update on public.applications to authenticated;
grant select, insert, update on public.placements to authenticated;
grant select, insert, update on public.daily_diary_entries to authenticated;
grant select, insert on public.internship_reports to authenticated;
grant update (storage_path, filename) on public.internship_reports to authenticated;
grant select, insert on public.host_report_responses to authenticated;
grant update (response) on public.host_report_responses to authenticated;
grant select, insert, update on public.assessments to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert on public.locations to authenticated;

create policy "profiles_read_self_or_work_assignment"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.leap_role() = 'coordinator'
  or public.leap_is_assigned_supervisor(id)
  or public.leap_is_assigned_host(id)
  or public.leap_is_assigned_lecturer(id)
);
create policy "participants_read_host_organisations"
on public.host_organizations for select to authenticated
using (
  public.leap_role() = 'coordinator'
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.host_org_id = id and p.role = 'host'
  )
);
create policy "coordinator_manages_host_organisations"
on public.host_organizations for all to authenticated
using (public.leap_role() = 'coordinator')
with check (public.leap_role() = 'coordinator');
create policy "coordinator_manages_leap_settings"
on public.leap_settings for all to authenticated
using (public.leap_role() = 'coordinator')
with check (public.leap_role() = 'coordinator');
revoke execute on function public.leap_profile_for_work(uuid) from public, anon;
grant execute on function public.leap_profile_for_work(uuid) to authenticated;
revoke execute on function public.leap_can_submit_application() from public, anon;
grant execute on function public.leap_can_submit_application() to authenticated;
revoke execute on function public.leap_set_account_status(uuid, text) from public, anon;
grant execute on function public.leap_set_account_status(uuid, text) to authenticated;
revoke execute on function public.leap_update_staff_profile(uuid, jsonb, text) from public, anon;
grant execute on function public.leap_update_staff_profile(uuid, jsonb, text) to authenticated;
revoke execute on function public.leap_role() from public, anon;
revoke execute on function public.leap_is_assigned_supervisor(uuid) from public, anon;
revoke execute on function public.leap_is_assigned_host(uuid) from public, anon;
revoke execute on function public.leap_is_assigned_lecturer(uuid) from public, anon;
revoke execute on function public.leap_can_message(uuid) from public, anon;
grant execute on function public.leap_role() to authenticated;
grant execute on function public.leap_is_assigned_supervisor(uuid) to authenticated;
grant execute on function public.leap_is_assigned_host(uuid) to authenticated;
grant execute on function public.leap_is_assigned_lecturer(uuid) to authenticated;
grant execute on function public.leap_can_message(uuid) to authenticated;
create policy "applications_read_owner_or_coordinator"
on public.applications for select to authenticated
using (student_id = (select auth.uid()) or public.leap_role() = 'coordinator');
create policy "students_submit_own_application"
on public.applications for insert to authenticated
with check (
  student_id = (select auth.uid())
  and public.leap_role() = 'student'
  and status = 'submitted'
  and coordinator_response is null
  and public.leap_can_submit_application()
);
create policy "coordinator_decides_applications"
on public.applications for update to authenticated
using (public.leap_role() = 'coordinator')
with check (public.leap_role() = 'coordinator');
create policy "students_resubmit_returned_application"
on public.applications for update to authenticated
using (student_id = (select auth.uid()) and status = 'returned')
with check (
  student_id = (select auth.uid())
  and status = 'submitted'
  and public.leap_can_submit_application()
);

create policy "placements_visible_to_involved_roles"
on public.placements for select to authenticated
using (
  student_id = (select auth.uid())
  or public.leap_is_assigned_host(student_id)
  or supervisor_id = (select auth.uid())
  or lecturer_id = (select auth.uid())
  or public.leap_role() = 'coordinator'
);
create policy "coordinator_manages_placements"
on public.placements for all to authenticated
using (public.leap_role() = 'coordinator')
with check (public.leap_role() = 'coordinator');
grant update on public.placements to authenticated;
revoke execute on function public.leap_respond_to_placement(uuid, text, text) from public, anon;
grant execute on function public.leap_respond_to_placement(uuid, text, text) to authenticated;

create policy "diary_entries_visible_to_owner_or_assigned_reviewers"
on public.daily_diary_entries for select to authenticated
using (
  student_id = (select auth.uid())
  or public.leap_is_assigned_supervisor(student_id)
  or public.leap_role() = 'coordinator'
);
create policy "students_create_diary_entries_for_own_placement"
on public.daily_diary_entries for insert to authenticated
with check (
  student_id = (select auth.uid())
  and public.leap_role() = 'student'
  and exists (
    select 1 from public.placements p
    where p.id = placement_id and p.student_id = (select auth.uid())
      and activity_date between p.start_date and p.end_date
  )
  and status = 'pending'
  and supervisor_response is null
);
create policy "students_resubmit_returned_diary_entries"
on public.daily_diary_entries for update to authenticated
using (student_id = (select auth.uid()) and status = 'returned')
with check (
  student_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.placements p
    where p.id = placement_id and p.student_id = (select auth.uid())
      and activity_date between p.start_date and p.end_date
  )
);
revoke update on public.daily_diary_entries from authenticated;
grant update (activity_date, activity, skills, hours, status) on public.daily_diary_entries to authenticated;
revoke execute on function public.leap_review_diary_entry(uuid, text, text) from public, anon;
grant execute on function public.leap_review_diary_entry(uuid, text, text) to authenticated;

create policy "reports_visible_to_involved_roles"
on public.internship_reports for select to authenticated
using (
  student_id = (select auth.uid())
  or public.leap_is_assigned_supervisor(student_id)
  or public.leap_is_assigned_host(student_id)
  or public.leap_role() = 'coordinator'
);
create policy "students_upload_own_report"
on public.internship_reports for insert to authenticated
with check (
  student_id = (select auth.uid())
  and public.leap_role() = 'student'
  and host_response is null
  and exists (
    select 1 from public.placements p
    where p.id = placement_id and p.student_id = (select auth.uid())
      and storage_path like (select auth.uid())::text || '/%'
  )
);
create policy "students_replace_own_report"
on public.internship_reports for update to authenticated
using (student_id = (select auth.uid()) and public.leap_role() = 'student')
with check (
  student_id = (select auth.uid())
  and public.leap_role() = 'student'
  and exists (
    select 1 from public.placements p
    where p.id = placement_id and p.student_id = (select auth.uid())
      and storage_path like (select auth.uid())::text || '/%'
  )
);
create policy "participants_read_host_report_responses"
on public.host_report_responses for select to authenticated
using (
  public.leap_role() = 'coordinator'
  or host_id = (select auth.uid())
  or exists (
    select 1 from public.internship_reports r
    where r.id = report_id and (
      r.student_id = (select auth.uid())
      or public.leap_is_assigned_supervisor(r.student_id)
    )
  )
);
create policy "assigned_host_sends_report_response"
on public.host_report_responses for insert to authenticated
with check (
  host_id = (select auth.uid())
  and public.leap_role() = 'host'
  and exists (
    select 1 from public.internship_reports r
    where r.id = report_id and public.leap_is_assigned_host(r.student_id)
  )
);
create policy "assigned_host_updates_report_response"
on public.host_report_responses for update to authenticated
using (
  host_id = (select auth.uid())
  and public.leap_role() = 'host'
  and exists (
    select 1 from public.internship_reports r
    where r.id = report_id and public.leap_is_assigned_host(r.student_id)
  )
)
with check (
  host_id = (select auth.uid())
  and public.leap_role() = 'host'
  and exists (
    select 1 from public.internship_reports r
    where r.id = report_id and public.leap_is_assigned_host(r.student_id)
  )
);

create policy "assessments_visible_to_student_and_reviewers"
on public.assessments for select to authenticated
using (
  exists (select 1 from public.placements p where p.id = placement_id and p.student_id = (select auth.uid()))
  or public.leap_role() = 'coordinator'
  or exists (select 1 from public.placements p where p.id = placement_id and p.supervisor_id = (select auth.uid()))
  or exists (select 1 from public.placements p where p.id = placement_id and public.leap_is_assigned_host(p.student_id))
  or exists (select 1 from public.placements p where p.id = placement_id and p.lecturer_id = (select auth.uid()))
);
create policy "supervisors_record_assigned_assessments"
on public.assessments for all to authenticated
using (
  assessed_by = (select auth.uid())
  and public.leap_role() = 'supervisor'
  and component in ('LOGBOOK', 'REPORT', 'CAREER_FAIR')
  and exists (select 1 from public.placements p where p.id = placement_id and p.supervisor_id = (select auth.uid()))
)
with check (
  assessed_by = (select auth.uid())
  and public.leap_role() = 'supervisor'
  and component in ('LOGBOOK', 'REPORT', 'CAREER_FAIR')
  and exists (select 1 from public.placements p where p.id = placement_id and p.supervisor_id = (select auth.uid()))
);
create policy "hosts_record_form_d_for_assigned_placements"
on public.assessments for all to authenticated
using (
  assessed_by = (select auth.uid()) and public.leap_role() = 'host'
  and component = 'FORM_D'
  and exists (select 1 from public.placements p where p.id = placement_id and public.leap_is_assigned_host(p.student_id))
)
with check (
  assessed_by = (select auth.uid()) and public.leap_role() = 'host'
  and component = 'FORM_D'
  and exists (select 1 from public.placements p where p.id = placement_id and public.leap_is_assigned_host(p.student_id))
);
create policy "students_record_own_self_evaluation"
on public.assessments for all to authenticated
using (
  assessed_by = (select auth.uid()) and public.leap_role() = 'student'
  and component = 'SELF_EVAL'
  and exists (select 1 from public.placements p where p.id = placement_id and p.student_id = (select auth.uid()))
)
with check (
  assessed_by = (select auth.uid()) and public.leap_role() = 'student'
  and component = 'SELF_EVAL'
  and exists (select 1 from public.placements p where p.id = placement_id and p.student_id = (select auth.uid()))
);

create policy "message_participants_read_messages"
on public.messages for select to authenticated
using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy "send_only_to_role_permitted_recipients"
on public.messages for insert to authenticated
with check (sender_id = (select auth.uid()) and public.leap_can_message(recipient_id));

create policy "location_checkins_visible_to_owner_and_assigned_supervisor"
on public.locations for select to authenticated
using (
  profile_id = (select auth.uid())
  or public.leap_is_assigned_supervisor(profile_id)
  or public.leap_is_assigned_host(profile_id)
  or exists (
    select 1 from public.placements p
    where p.student_id = (select auth.uid()) and p.supervisor_id = profile_id
  )
);
create policy "users_create_own_location_checkins"
on public.locations for insert to authenticated
with check (profile_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'internship-documents',
  'internship-documents',
  false,
  5242880,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do nothing;

create policy "assigned_roles_read_internship_documents"
on storage.objects for select to authenticated
using (
  bucket_id = 'internship-documents'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or public.leap_role() = 'coordinator'
    or public.leap_is_assigned_supervisor(((storage.foldername(name))[1])::uuid)
    or public.leap_is_assigned_host(((storage.foldername(name))[1])::uuid)
  )
);
create policy "students_upload_documents_to_own_folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'internship-documents'
  and public.leap_role() = 'student'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "students_update_own_documents"
on storage.objects for update to authenticated
using (
  bucket_id = 'internship-documents'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'internship-documents'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
