import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('LEAP_ALLOWED_ORIGIN') || '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const roles = new Set(['coordinator', 'supervisor', 'host', 'lecturer']);
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validPhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  return /^\+?[0-9][0-9\s().-]*$/.test(value) && digits.length >= 7 && digits.length <= 15;
};
const response = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('Authorization') || '';
  if (!authorization.startsWith('Bearer ')) return response({ error: 'Sign in as a coordinator first.' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey)
    return response({ error: 'The staff invitation service is not configured.' }, 503);

  const callerClient = createClient(url, anonKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: authError } = await callerClient.auth.getUser();
  const caller = userData.user;
  if (authError || !caller) return response({ error: 'The coordinator session is invalid or expired.' }, 401);

  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: coordinator, error: profileError } = await adminClient
    .from('profiles')
    .select('role,status')
    .eq('id', caller.id)
    .maybeSingle();
  if (profileError) {
    console.error('Coordinator profile lookup failed:', profileError.message);
    return response({ error: 'Could not verify coordinator permissions.' }, 500);
  }
  if (!coordinator || coordinator.role !== 'coordinator' || coordinator.status !== 'active')
    return response({ error: 'Only an active coordinator can invite staff accounts.' }, 403);

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return response({ error: 'The invitation request must contain valid JSON.' }, 400);
  }

  const role = String(payload.role || '');
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const phone = String(payload.phone || '').trim();
  const staffId = String(payload.staffId || '').trim();
  const faculty = String(payload.faculty || '').trim();
  const department = String(payload.department || '').trim();
  const jobTitle = String(payload.jobTitle || '').trim();
  const programmes = Array.isArray(payload.programmes)
    ? payload.programmes.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const accessScope = Array.isArray(payload.accessScope)
    ? payload.accessScope.map((item) => String(item).trim()).filter(Boolean)
    : [];

  if (!roles.has(role) || !name || !validEmail(email) || !validPhone(phone) || !jobTitle)
    return response({ error: 'Complete the required account details with valid email and phone values.' }, 400);
  if (role !== 'host' && (!staffId || !faculty || (role !== 'coordinator' && !department)))
    return response({ error: 'Staff ID, faculty and the required department are mandatory.' }, 400);
  if ((role === 'supervisor' || role === 'lecturer') && programmes.length === 0)
    return response({ error: 'Select at least one supervised programme.' }, 400);

  const { data: duplicateEmail, error: emailError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (emailError) {
    console.error('Duplicate email check failed:', emailError.message);
    return response({ error: 'Could not check for duplicate accounts.' }, 500);
  }
  if (duplicateEmail) return response({ error: 'An account already uses this email address.' }, 409);

  if (staffId) {
    const { data: duplicateStaffId, error: staffError } = await adminClient
      .from('profiles')
      .select('id')
      .ilike('staff_id', staffId)
      .maybeSingle();
    if (staffError) {
      console.error('Duplicate Staff ID check failed:', staffError.message);
      return response({ error: 'Could not check for duplicate Staff IDs.' }, 500);
    }
    if (duplicateStaffId) return response({ error: 'That Staff ID is already assigned.' }, 409);
  }

  let organisationId: string | null = null;
  let createdOrganisationId: string | null = null;
  if (role === 'host') {
    const organisation = payload.hostOrganization as Record<string, unknown> | null;
    if (!organisation) return response({ error: 'Host organisation details are required.' }, 400);
    const organisationName = String(organisation.name || '').trim();
    const sector = String(organisation.sector || '').trim();
    const organisationEmail = String(organisation.email || '').trim().toLowerCase();
    const organisationPhone = String(organisation.phone || '').trim();
    const address = String(organisation.address || '').trim();
    if (
      !organisationName ||
      !sector ||
      !validEmail(organisationEmail) ||
      !validPhone(organisationPhone) ||
      !address
    )
      return response({ error: 'Complete the host organisation details with valid email and phone values.' }, 400);

    if (organisation.isNew === true) {
      const { data: host, error: hostError } = await adminClient
        .from('host_organizations')
        .insert({
          name: organisationName,
          sector,
          email: organisationEmail,
          phone: organisationPhone,
          address,
          business_registration_number: String(organisation.registrationNumber || '').trim() || null,
          created_by: caller.id,
        })
        .select('id')
        .single();
      if (hostError) {
        console.error('Host organisation creation failed:', hostError.message);
        return response({ error: 'The organisation already exists or could not be saved.' }, hostError.code === '23505' ? 409 : 500);
      }
      organisationId = host.id;
      createdOrganisationId = host.id;
    } else {
      const requestedId = String(organisation.id || '');
      let existingQuery = adminClient
        .from('host_organizations')
        .select('id')
        .eq('status', 'active');
      if (requestedId) existingQuery = existingQuery.eq('id', requestedId);
      else existingQuery = existingQuery.eq('name', organisationName).eq('email', organisationEmail);
      const { data: host, error: hostError } = await existingQuery.maybeSingle();
      if (hostError) {
        console.error('Host organisation lookup failed:', hostError.message);
        return response({ error: 'Could not verify the selected host organisation.' }, 500);
      }
      if (!host) return response({ error: 'Select an existing active host organisation.' }, 404);
      organisationId = host.id;
    }
  }

  const invitationId = crypto.randomUUID();
  const details = {
    name,
    staffId: staffId || null,
    phone,
    faculty: faculty || null,
    department: department || null,
    facultyDepartment: role === 'coordinator' ? faculty : null,
    jobTitle,
    accessScope,
    programmes,
  };
  const { error: inviteRowError } = await adminClient.from('leap_invitations').insert({
    id: invitationId,
    email,
    role,
    invited_by: caller.id,
    details,
    host_organization_id: organisationId,
  });
  if (inviteRowError) {
    console.error('Invitation record creation failed:', inviteRowError.message);
    if (createdOrganisationId)
      await adminClient.from('host_organizations').delete().eq('id', createdOrganisationId);
    return response({ error: inviteRowError.code === '23505' ? 'An invitation already exists for this email address or Staff ID.' : 'Could not prepare the invitation.' }, inviteRowError.code === '23505' ? 409 : 500);
  }

  const inviteOptions: { data: Record<string, string>; redirectTo?: string } = {
    data: { leap_invitation_id: invitationId },
  };
  const redirectTo = Deno.env.get('LEAP_INVITE_REDIRECT_URL');
  if (redirectTo) inviteOptions.redirectTo = redirectTo;
  const { data: invitedUser, error: sendError } = await adminClient.auth.admin.inviteUserByEmail(
    email,
    inviteOptions,
  );
  if (sendError || !invitedUser.user) {
    console.error('Supabase Auth invitation failed:', sendError?.message || 'No invited user returned.');
    await adminClient.from('leap_invitations').delete().eq('id', invitationId);
    if (createdOrganisationId)
      await adminClient.from('host_organizations').delete().eq('id', createdOrganisationId);
    return response({ error: 'Supabase could not send the invitation. Check Auth email configuration and try again.' }, 502);
  }

  const { error: updateError } = await adminClient
    .from('leap_invitations')
    .update({ auth_user_id: invitedUser.user.id, status: 'sent' })
    .eq('id', invitationId);
  if (updateError) {
    console.error('Invitation status update failed:', updateError.message);
    return response({ error: 'The invitation was sent, but its status could not be recorded. Contact the administrator.' }, 500);
  }

  return response({
    invitationId,
    profileId: invitedUser.user.id,
    organizationId,
    status: 'sent',
  });
});
