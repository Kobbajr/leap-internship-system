/* Optional Supabase REST bridge. Use only a project URL, anon key and signed-in user JWT. */
(function () {
  const config = () => window.LEAP_SUPABASE_CONFIG || {},
    endpoint = (table, query = '') => `${String(config().url || '').replace(/\/$/, '')}/rest/v1/${table}${query}`,
    accessToken = async () => {
      const current = config();
      const supplied =
        typeof current.getAccessToken === 'function'
          ? await current.getAccessToken()
          : window.LEAP_SUPABASE_SESSION && window.LEAP_SUPABASE_SESSION.accessToken;
      return supplied || '';
    },
    request = async (table, query, options = {}) => {
      const current = config(),
        token = await accessToken();
      if (!current.url || !current.anonKey || !token)
        throw new Error('Supabase URL, anon key and authenticated access token are required.');
      const response = await fetch(endpoint(table, query), {
        ...options,
        headers: {
          apikey: current.anonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
      });
      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Supabase request failed (${response.status}): ${detail}`);
      }
      if (response.status === 204) return null;
      return response.json();
    };
  const invokeFunction = async (name, body) => {
    const current = config(),
      token = await accessToken();
    if (!current.url || !current.anonKey || !token)
      throw new Error('Supabase URL, anon key and an authenticated coordinator token are required.');
    const response = await fetch(`${String(current.url).replace(/\/$/, '')}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        apikey: current.anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Supabase function failed (${response.status}).`);
    return result;
  };
  window.LEAP_SUPABASE = Object.freeze({
    isReady: async () => {
      const current = config();
      return !!(current.url && current.anonKey && (await accessToken()));
    },
    myProfile: () => request('rpc/leap_my_profile', '', { method: 'POST', body: '{}' }),
    registerSelf: (payload) =>
      request('rpc/leap_register_self', '', { method: 'POST', body: JSON.stringify({ payload }) }),
    submitAccountRequest: (payload) =>
      request('rpc/leap_submit_account_request', '', { method: 'POST', body: JSON.stringify({ payload }) }),
    listAccountRequests: () =>
      request('rpc/leap_list_account_requests', '', { method: 'POST', body: '{}' }),
    reviewAccountRequest: ({ requestId, decision }) =>
      request('rpc/leap_review_account_request', '', {
        method: 'POST',
        body: JSON.stringify({ target: requestId, decision }),
      }),
    hostOrganization: (hostId) =>
      request(
        'host_organizations',
        `?select=id,name,sector,email,phone,address,status&id=eq.${encodeURIComponent(hostId)}`,
      ),
    sendMessage: ({ senderId, recipientId, body }) =>
      request('messages', '', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          sender_id: senderId,
          recipient_id: recipientId,
          body,
        }),
      }),
    listMessages: (senderId, recipientId) => {
      const pair = `or=(and(sender_id.eq.${encodeURIComponent(senderId)},recipient_id.eq.${encodeURIComponent(recipientId)}),and(sender_id.eq.${encodeURIComponent(recipientId)},recipient_id.eq.${encodeURIComponent(senderId)}))`;
      return request(
        'messages',
        `?select=id,sender_id,recipient_id,body,created_at&${pair}&order=created_at.asc`,
      );
    },
    saveLocation: ({
      profileId,
      latitude,
      longitude,
      accuracy,
      clientRecordId,
      recordType,
      placementId,
      studentId,
      diaryEntryId,
      relatedRecordId,
      hostOrganizationId,
      supervisorId,
      visitNotes,
      confirmed,
      capturedAt,
    }) =>
      request('locations', '', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({
          profile_id: profileId,
          latitude,
          longitude,
          accuracy,
          client_record_id: clientRecordId,
          record_type: recordType,
          placement_id: placementId,
          student_id: studentId,
          diary_entry_id: diaryEntryId,
          related_record_id: relatedRecordId,
          host_organization_id: hostOrganizationId,
          supervisor_id: supervisorId,
          visit_notes: visitNotes,
          confirmed,
          demo: false,
          captured_at: capturedAt,
        }),
      }),
    listLocations: () =>
      request(
        'locations',
        '?select=id,client_record_id,profile_id,record_type,placement_id,student_id,diary_entry_id,related_record_id,host_organization_id,supervisor_id,latitude,longitude,accuracy,captured_at,demo,visit_notes,confirmed&order=captured_at.desc',
      ),
    resolvePlacementForLocation: ({ studentProfileId }) =>
      request(
        'placements',
        `?select=id,student_id,host_id,supervisor_id&student_id=eq.${encodeURIComponent(studentProfileId)}&status=in.(confirmed,active,completed)&order=created_at.desc&limit=10`,
      ),
    resolveDiaryEntryForLocation: ({ placementId, studentProfileId, activityDate, activityText }) =>
      request(
        'daily_diary_entries',
        `?select=id&placement_id=eq.${encodeURIComponent(placementId)}&student_id=eq.${encodeURIComponent(studentProfileId)}&activity_date=eq.${encodeURIComponent(activityDate)}&activity=eq.${encodeURIComponent(activityText)}&order=created_at.desc&limit=2`,
      ),
    inviteStaff: (payload) => invokeFunction('invite-staff', payload),
    updateStaff: ({ profileId, details, status }) =>
      request('rpc/leap_update_staff_profile', '', {
        method: 'POST',
        body: JSON.stringify({
          target_profile: profileId,
          staff_details: details,
          new_status: status,
        }),
      }),
    setAccountStatus: ({ profileId, status }) =>
      request('rpc/leap_set_account_status', '', {
        method: 'POST',
        body: JSON.stringify({ target_profile: profileId, new_status: status }),
      }),
    verifyStudent: ({ profileId, credits, fees }) =>
      request('rpc/leap_verify_student', '', {
        method: 'POST',
        body: JSON.stringify({ target_profile: profileId, credits, fees }),
      }),
    listApplications: () =>
      request(
        'applications',
        '?select=id,student_id,status,preferred_sector,preferred_host_id,statement,supporting_files,eligibility_snapshot,coordinator_response,created_at&order=created_at.desc',
      ),
    submitApplication: (row) =>
      request('applications', '', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(row),
      }),
    updateApplication: (id, patch) =>
      request(`applications?id=eq.${encodeURIComponent(id)}`, '', {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      }),
    listPlacements: () =>
      request(
        'placements',
        '?select=id,application_id,student_id,host_id,supervisor_id,lecturer_id,status,start_date,end_date,host_response,created_at&order=created_at.desc',
      ),
    createPlacement: (row) =>
      request('placements', '', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(row),
      }),
    updatePlacement: (id, patch) =>
      request(`placements?id=eq.${encodeURIComponent(id)}`, '', {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      }),
    respondToPlacement: ({ placementId, status, response }) =>
      request('rpc/leap_respond_to_placement', '', {
        method: 'POST',
        body: JSON.stringify({
          target_placement: placementId,
          response_status: status,
          response_text: response || null,
        }),
      }),
    listProfiles: () =>
      request(
        'profiles',
        '?select=id,email,role,display_name,status,student_number,programme,semester,internship_type,credits_earned,fees_cleared,academic_issues,grade_eligible,host_org_id&order=role.asc,display_name.asc',
      ),
    listHostOrganizations: () =>
      request('host_organizations', '?select=id,name,sector,email,phone,address,status&order=name.asc'),
  });
})();
