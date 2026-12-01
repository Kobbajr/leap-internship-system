-- Self-service profile read for the signed-in account.
-- The profiles table grants only (id, role) to authenticated users, so the
-- frontend needs a narrow RPC to mirror its own account locally after sign-in.
create or replace function public.leap_my_profile()
returns table (
  id uuid,
  email text,
  role text,
  display_name text,
  status text,
  staff_id text,
  phone text,
  faculty text,
  department text,
  faculty_department text,
  job_title text,
  access_scope text[],
  supervised_programmes text[],
  student_number text,
  programme text,
  internship_type text,
  semester smallint,
  fees_cleared boolean,
  credits_earned integer,
  academic_issues boolean,
  grade_eligible boolean,
  host_org_id uuid
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.email, p.role, p.display_name, p.status, p.staff_id,
    p.phone, p.faculty, p.department, p.faculty_department, p.job_title,
    p.access_scope, p.supervised_programmes, p.student_number, p.programme,
    p.internship_type, p.semester, p.fees_cleared, p.credits_earned,
    p.academic_issues, p.grade_eligible, p.host_org_id
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke execute on function public.leap_my_profile() from public, anon;
grant execute on function public.leap_my_profile() to authenticated;