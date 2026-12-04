/* Supabase Auth (GoTrue) session client. Demo accounts stay in localStorage. */
(function () {
  const SESSION_KEY = 'leap_sb_session_v1';
  const config = () => window.LEAP_SUPABASE_CONFIG || {};
  const base = () => String(config().url || '').replace(/\/$/, '');
  let session = null,
    restored = false,
    refreshing = null;

  const readStored = () => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (error) {
      return null;
    }
  };
  const writeStored = (value) => {
    session = value;
    try {
      if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
      else localStorage.removeItem(SESSION_KEY);
    } catch (error) {}
  };
  const storeSession = (payload) => {
    if (!payload || !payload.access_token) throw new Error('Supabase did not return a session.');
    const expiresIn = Number(payload.expires_in) > 0 ? Number(payload.expires_in) : 3600;
    writeStored({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token || '',
      user: payload.user || null,
      expires_at: Date.now() + expiresIn * 1000,
    });
    return session;
  };
  const errorMessage = async (response) => {
    let detail = '';
    try {
      const body = await response.json();
      detail = body.error_description || body.msg || body.message || body.error || '';
    } catch (error) {}
    const failure = new Error(detail || `Supabase authentication failed (${response.status}).`);
    failure.status = response.status;
    return failure;
  };
  const authenticate = async (path, body) => {
    if (typeof fetch !== 'function') throw new Error('This browser cannot contact Supabase.');
    const response = await fetch(`${base()}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: config().anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw await errorMessage(response);
    return storeSession(await response.json());
  };
  const refreshIfNeeded = async () => {
    if (!session) return null;
    if (!session.refresh_token || session.expires_at - Date.now() > 60000) return session;
    if (!refreshing) {
      refreshing = authenticate('token?grant_type=refresh_token', {
        refresh_token: session.refresh_token,
      })
        .catch(() => {
          writeStored(null);
          return null;
        })
        .finally(() => {
          refreshing = null;
        });
    }
    return refreshing;
  };
  const restore = async () => {
    if (!restored) {
      restored = true;
      session = readStored();
    }
    return refreshIfNeeded();
  };
  const accessToken = async () => {
    if (!config().url || !config().anonKey) return '';
    const current = await restore().catch(() => null);
    return current && current.access_token ? current.access_token : '';
  };
  const currentSession = () => session || readStored();
  const currentUser = () => {
    const active = currentSession();
    return (active && active.user) || null;
  };
  const signIn = async (email, password) => {
    const result = await authenticate('token?grant_type=password', { email, password });
    restored = true;
    return result;
  };
  const signUp = async (email, password, metadata = {}, redirectTo = '') => {
    if (typeof fetch !== 'function') throw new Error('This browser cannot contact Supabase.');
    if (!base() || !config().anonKey) throw new Error('Live Supabase registration is not configured.');
    const target = redirectTo ? `signup?redirect_to=${encodeURIComponent(redirectTo)}` : 'signup';
    const response = await fetch(`${base()}/auth/v1/${target}`, {
      method: 'POST',
      headers: { apikey: config().anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, data: metadata }),
    });
    if (!response.ok) throw await errorMessage(response);
    const payload = await response.json();
    if (payload && payload.access_token) {
      storeSession(payload);
      restored = true;
      return { session: session, user: payload.user || null };
    }
    return { session: null, user: payload.user || (payload && payload.id ? payload : null) };
  };
  const resendConfirmation = async (email) => {
    if (!base() || !config().anonKey) throw new Error('Live Supabase registration is not configured.');
    const response = await fetch(`${base()}/auth/v1/resend`, {
      method: 'POST',
      headers: { apikey: config().anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'signup', email }),
    });
    if (!response.ok) throw await errorMessage(response);
    return true;
  };
  const oauthRedirectUrl = () => location.origin + location.pathname;
  const beginOAuth = async (provider, options = {}) => {
    if (!base() || !config().anonKey) throw new Error('Live Supabase sign-in is not configured.');
    let providerEnabled = true;
    try {
      const response = await fetch(`${base()}/auth/v1/settings`, {
        headers: { apikey: config().anonKey },
      });
      if (response.ok) {
        const settings = await response.json();
        providerEnabled = !(settings && settings.external && settings.external[provider] === false);
      }
    } catch (error) {}
    if (!providerEnabled)
      throw new Error(
        'Google sign-in is not enabled for this LEAP project yet. Ask the administrator to add the Google OAuth client, or sign in with your LEAP email and password.',
      );
    try {
      sessionStorage.setItem('leap_oauth_return', location.hash || '#/');
    } catch (error) {}
    const redirectTo = options.redirectTo || oauthRedirectUrl();
    location.assign(
      `${base()}/auth/v1/authorize?provider=${encodeURIComponent(provider)}&redirect_to=${encodeURIComponent(redirectTo)}`,
    );
  };
  const redirectParams = () => {
    const raw = String(location.hash || '').replace(/^#/, '');
    if (!raw || raw.startsWith('/')) return {};
    const params = {};
    new URLSearchParams(raw).forEach((value, key) => {
      params[key] = value;
    });
    return params;
  };
  const restoreRoute = () => {
    let route = '#/';
    try {
      route = sessionStorage.getItem('leap_oauth_return') || '#/';
      sessionStorage.removeItem('leap_oauth_return');
    } catch (error) {}
    try {
      history.replaceState(null, '', location.pathname + location.search + route);
    } catch (error) {}
    return route;
  };
  const completeRedirect = async () => {
    const params = redirectParams();
    if (!params.access_token && !params.error && !params.error_description) return false;
    restoreRoute();
    if (params.error_description || params.error) {
      const failure = new Error(params.error_description || params.error);
      failure.status = 400;
      throw failure;
    }
    storeSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
      expires_in: Number(params.expires_in) || 3600,
    });
    restored = true;
    try {
      const response = await fetch(`${base()}/auth/v1/user`, {
        headers: { apikey: config().anonKey, Authorization: `Bearer ${params.access_token}` },
      });
      if (response.ok && session) {
        session.user = await response.json();
        writeStored(session);
      }
    } catch (error) {}
    return true;
  };
  const signOut = async () => {
    const active = currentSession();
    writeStored(null);
    restored = true;
    if (active && active.access_token && typeof fetch === 'function' && base()) {
      try {
        await fetch(`${base()}/auth/v1/logout`, {
          method: 'POST',
          headers: { apikey: config().anonKey, Authorization: `Bearer ${active.access_token}` },
        });
      } catch (error) {}
    }
  };

  window.LEAP_SUPABASE_AUTH = Object.freeze({
    signIn,
    signUp,
    resendConfirmation,
    beginOAuth,
    completeRedirect,
    signOut,
    restore,
    accessToken,
    currentSession,
    currentUser,
  });
})();