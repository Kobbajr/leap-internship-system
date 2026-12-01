-- Google self-registration: students and coordinators activate immediately,
-- supervisors and hosts file a request a coordinator reviews.
create table if not exists public.account_requests (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('host', 'supervisor')),
  display_name text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.account_requests enable row level security;
revoke all on public.account_requests from public, anon, authenticated;

create or replace function public.leap_register_self(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  account uuid := (select auth.uid());
  account_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  requested_role text := payload ->> 'role';
  display_name text := nullif(trim(payload ->> 'name'), '');
begin
  if account is null then
    raise exception 'Sign in with Google before creating an account';
  end if;
  if exists (select 1 from public.profiles where id = account) then
    raise exception 'This account already has a LEAP profile';
  end if;

  if requested_role = 'student' then
    if display_name is null
      or coalesce(payload ->> 'studentNumber', '') = ''
      or coalesce(payload ->> 'programme', '') = ''
      or coalesce(payload ->> 'internshipType', '') = ''
      or coalesce(payload ->> 'semester', '') = '' then
      raise exception 'Complete your name, student number, programme and semester';
    end if;
    insert into public.profiles (
      id, email, role, display_name, status, student_number, programme,
      internship_type, semester
    ) values (
      account, account_email, 'student', display_name, 'active',
      payload ->> 'studentNumber', payload ->> 'programme',
      payload ->> 'internshipType', (payload ->> 'semester')::smallint
    );
  elsif requested_role = 'coordinator' then
    if display_name is null
      or coalesce(payload ->> 'staffId', '') = ''
      or coalesce(payload ->> 'facultyDepartment', '') = '' then
      raise exception 'Complete your name, Staff ID and faculty or department';
    end if;
    insert into public.profiles (
      id, email, role, display_name, status, staff_id, phone, faculty,
      department, faculty_department, job_title, access_scope
    ) values (
      account, account_email, 'coordinator', display_name, 'active',
      payload ->> 'staffId', nullif(payload ->> 'phone', ''),
      nullif(payload ->> 'facultyDepartment', ''), nullif(payload ->> 'department', ''),
      payload ->> 'facultyDepartment', nullif(payload ->> 'jobTitle', ''),
      coalesce(array(select jsonb_array_elements_text(payload -> 'accessScope')), '{}')
    );
  else
    raise exception 'Only student and coordinator accounts activate immediately';
  end if;

  return account;
end
$$;

create or replace function public.leap_submit_account_request(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  account uuid := (select auth.uid());
  account_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  requested_role text := payload ->> 'role';
  display_name text := nullif(trim(payload ->> 'name'), '');
  request_id uuid;
begin
  if account is null then
    raise exception 'Sign in with Google before requesting an account';
  end if;
  if exists (select 1 from public.profiles where id = account) then
    raise exception 'This account already has a LEAP profile';
  end if;
  if requested_role not in ('host', 'supervisor') then
    raise exception 'Only supervisor and host requests need coordinator approval';
  end if;
  if display_name is null then
    raise exception 'Enter the full name for this account';
  end if;

  insert into public.account_requests (auth_user_id, email, role, display_name, details)
  values (account, account_email, requested_role, display_name, payload)
  on conflict (auth_user_id) do update
    set email = excluded.email,
        role = excluded.role,
        display_name = excluded.display_name,
        details = excluded.details,
        status = 'pending',
        reviewed_by = null,
        reviewed_at = null
  returning id into request_id;

  return request_id;
end
$$;

create or replace function public.leap_list_account_requests()
returns table (
  id uuid,
  email text,
  role text,
  display_name text,
  details jsonb,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if public.leap_role() <> 'coordinator' then
    raise exception 'Only coordinators can review account requests';
  end if;
  return query
    select r.id, r.email, r.role, r.display_name, r.details, r.created_at
    from public.account_requests r
    where r.status = 'pending'
    order by r.created_at asc;
end
$$;

create or replace function public.leap_review_account_request(target uuid, decision text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  reviewer uuid := (select auth.uid());
  request public.account_requests%rowtype;
  organisation uuid;
  profile_id uuid;
begin
  if public.leap_role() <> 'coordinator' then
    raise exception 'Only coordinators can review account requests';
  end if;

  select * into request
  from public.account_requests
  where id = target and status = 'pending'
  for update;
  if not found then
    raise exception 'Request not found or already reviewed';
  end if;

  if decision = 'rejected' then
    update public.account_requests
    set status = 'rejected', reviewed_by = reviewer, reviewed_at = now()
    where id = target;
    return null;
  end if;
  if decision <> 'approved' then
    raise exception 'Unknown review decision';
  end if;

  if request.role = 'supervisor' then
    insert into public.profiles (
      id, email, role, display_name, status, staff_id, phone, faculty,
      department, job_title, supervised_programmes
    ) values (
      request.auth_user_id, request.email, 'supervisor', request.display_name, 'active',
      nullif(request.details ->> 'staffId', ''),
      nullif(request.details ->> 'phone', ''),
      nullif(request.details ->> 'faculty', ''),
      nullif(request.details ->> 'department', ''),
      nullif(request.details ->> 'jobTitle', ''),
      coalesce(array(select jsonb_array_elements_text(request.details -> 'programmes')), '{}')
    )
    returning id into profile_id;
  elsif request.role = 'host' then
    insert into public.host_organizations (
      name, sector, email, phone, address, business_registration_number, created_by
    ) values (
      request.details -> 'organization' ->> 'name',
      request.details -> 'organization' ->> 'sector',
      lower(request.details -> 'organization' ->> 'email'),
      request.details -> 'organization' ->> 'phone',
      request.details -> 'organization' ->> 'address',
      nullif(request.details -> 'organization' ->> 'registrationNumber', ''),
      reviewer
    )
    returning id into organisation;

    insert into public.profiles (
      id, email, role, display_name, status, phone, job_title, host_org_id
    ) values (
      request.auth_user_id, request.email, 'host', request.display_name, 'active',
      nullif(request.details ->> 'phone', ''),
      nullif(request.details ->> 'jobTitle', ''),
      organisation
    )
    returning id into profile_id;
  end if;

  update public.account_requests
  set status = 'approved', reviewed_by = reviewer, reviewed_at = now()
  where id = target;

  return profile_id;
end
$$;

revoke execute on function public.leap_register_self(jsonb) from public, anon;
revoke execute on function public.leap_submit_account_request(jsonb) from public, anon;
revoke execute on function public.leap_list_account_requests() from public, anon;
revoke execute on function public.leap_review_account_request(uuid, text) from public, anon;
grant execute on function public.leap_register_self(jsonb) to authenticated;
grant execute on function public.leap_submit_account_request(jsonb) to authenticated;
grant execute on function public.leap_list_account_requests() to authenticated;
grant execute on function public.leap_review_account_request(uuid, text) to authenticated;
