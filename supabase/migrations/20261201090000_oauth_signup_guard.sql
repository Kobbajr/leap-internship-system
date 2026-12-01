-- Google/OAuth sign-ups arrive without the academic details the student
-- profile constraint requires. Skipping the profile row keeps the auth user
-- creatable; the app then reports that no LEAP profile is linked yet.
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
  profile_number text;
  profile_programme text;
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
  profile_number := new.raw_user_meta_data ->> 'student_number';
  profile_programme := new.raw_user_meta_data ->> 'programme';

  if profile_number is null or profile_type is null or profile_semester is null then
    return new;
  end if;

  insert into public.profiles (
    id, email, role, display_name, student_number, programme, internship_type, semester
  ) values (
    new.id,
    lower(new.email),
    'student',
    coalesce(profile_name, split_part(new.email, '@', 1)),
    profile_number,
    profile_programme,
    profile_type,
    profile_semester
  );
  return new;
end
$$;

revoke execute on function public.leap_create_student_profile() from public, anon, authenticated;
