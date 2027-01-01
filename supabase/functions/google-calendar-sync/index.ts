import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_EVENTS_URL =
  'https://www.googleapis.com/calendar/v3/calendars/primary/events';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface SyncRequestBody {
  action?: 'connect' | 'callback' | 'sync' | 'status';
  code?: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleEventDateTime {
  dateTime?: string;
  date?: string;
}

interface GoogleCalendarEventItem {
  id?: string;
  status?: string;
  summary?: string;
  start?: GoogleEventDateTime;
  end?: GoogleEventDateTime;
}

interface GoogleCalendarListResponse {
  items?: GoogleCalendarEventItem[];
  nextSyncToken?: string;
  error?: { code?: number; message?: string };
}

interface OAuthTokenRow {
  user_id: string;
  access_token: string;
  refresh_token: string | null;
  token_expires_at: string | null;
  sync_token: string | null;
  last_synced_at: string | null;
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function toIsoBoundary(value: GoogleEventDateTime | undefined, isEnd: boolean): string | null {
  if (!value) {
    return null;
  }
  if (value.dateTime) {
    const parsed = new Date(value.dateTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  if (value.date) {
    const suffix = isEnd ? 'T23:59:59.000Z' : 'T00:00:00.000Z';
    const parsed = new Date(`${value.date}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Supabase runtime environment variables are not configured.' },
      500,
    );
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing Authorization bearer token.' }, 401);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'Unauthorized user session.' }, 401);
  }

  let body: SyncRequestBody;
  try {
    body = (await req.json()) as SyncRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const action = body.action;
  if (!action || !['connect', 'callback', 'sync', 'status'].includes(action)) {
    return jsonResponse(
      { error: 'Invalid action. Expected connect, callback, sync, or status.' },
      400,
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const googleClientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const googleClientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  const googleRedirectUri = Deno.env.get('GOOGLE_REDIRECT_URI');
  const isGoogleConfigured = Boolean(
    googleClientId && googleClientSecret && googleRedirectUri,
  );

  if (action === 'status') {
    const { data: tokenRow } = await adminClient
      .from('oauth_tokens')
      .select('last_synced_at')
      .eq('user_id', user.id)
      .eq('provider', 'google_calendar')
      .maybeSingle();

    return jsonResponse({
      configured: isGoogleConfigured,
      connected: Boolean(tokenRow),
      last_synced_at: tokenRow?.last_synced_at ?? null,
    });
  }

  if (!isGoogleConfigured || !googleClientId || !googleClientSecret || !googleRedirectUri) {
    return jsonResponse(
      {
        configured: false,
        connected: false,
        error:
          'Google Calendar OAuth is not configured on the server yet. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in Supabase Edge Function secrets.',
      },
      200,
    );
  }

  if (action === 'connect') {
    const params = new URLSearchParams({
      client_id: googleClientId,
      redirect_uri: googleRedirectUri,
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
    });

    return jsonResponse({
      configured: true,
      authUrl: `${GOOGLE_AUTH_URL}?${params.toString()}`,
    });
  }

  if (action === 'callback') {
    const code = body.code?.trim();
    if (!code) {
      return jsonResponse({ error: 'Missing OAuth authorization code.' }, 400);
    }

    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: googleClientId,
        client_secret: googleClientSecret,
        redirect_uri: googleRedirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenJson = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenJson.access_token) {
      return jsonResponse(
        {
          error:
            tokenJson.error_description ??
            tokenJson.error ??
            'Failed to exchange Google OAuth code.',
        },
        400,
      );
    }

    const expiresAt = tokenJson.expires_in
      ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
      : null;

    const { error: upsertError } = await adminClient
      .from('oauth_tokens')
      .upsert(
        {
          user_id: user.id,
          provider: 'google_calendar',
          access_token: tokenJson.access_token,
          refresh_token: tokenJson.refresh_token ?? null,
          token_expires_at: expiresAt,
        },
        { onConflict: 'user_id' },
      );

    if (upsertError) {
      return jsonResponse({ error: upsertError.message }, 500);
    }

    return jsonResponse({
      configured: true,
      connected: true,
      message: 'Google Calendar connected successfully.',
    });
  }

  // action === 'sync'
  const { data: storedToken, error: tokenFetchError } = await adminClient
    .from('oauth_tokens')
    .select(
      'user_id, access_token, refresh_token, token_expires_at, sync_token, last_synced_at',
    )
    .eq('user_id', user.id)
    .eq('provider', 'google_calendar')
    .maybeSingle<OAuthTokenRow>();

  if (tokenFetchError) {
    return jsonResponse({ error: tokenFetchError.message }, 500);
  }

  if (!storedToken) {
    return jsonResponse({
      configured: true,
      connected: false,
      error: 'Google Calendar is not connected yet. Connect your Google account first.',
    });
  }

  let accessToken = storedToken.access_token;
  const expiresMs = storedToken.token_expires_at
    ? new Date(storedToken.token_expires_at).getTime()
    : 0;

  if (expiresMs > 0 && expiresMs <= Date.now() + 60_000) {
    if (!storedToken.refresh_token) {
      return jsonResponse({
        configured: true,
        connected: false,
        error: 'Google access token expired and no refresh token is stored. Please reconnect.',
      });
    }

    const refreshRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: googleClientId,
        client_secret: googleClientSecret,
        refresh_token: storedToken.refresh_token,
        grant_type: 'refresh_token',
      }),
    });

    const refreshJson = (await refreshRes.json()) as GoogleTokenResponse;
    if (!refreshRes.ok || !refreshJson.access_token) {
      return jsonResponse(
        {
          error:
            refreshJson.error_description ??
            'Failed to refresh Google access token. Please reconnect.',
        },
        401,
      );
    }

    accessToken = refreshJson.access_token;
    const nextExpiresAt = refreshJson.expires_in
      ? new Date(Date.now() + refreshJson.expires_in * 1000).toISOString()
      : null;

    await adminClient
      .from('oauth_tokens')
      .update({
        access_token: accessToken,
        token_expires_at: nextExpiresAt,
      })
      .eq('user_id', user.id);
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const buildQuery = (syncToken: string | null) => {
    const params = new URLSearchParams({ singleEvents: 'true' });
    if (syncToken) {
      params.set('syncToken', syncToken);
    } else {
      params.set('timeMin', windowStart.toISOString());
      params.set('timeMax', windowEnd.toISOString());
      params.set('orderBy', 'startTime');
    }
    return `${GOOGLE_EVENTS_URL}?${params.toString()}`;
  };

  let eventsRes = await fetch(buildQuery(storedToken.sync_token), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  // Google returns 410 Gone when incremental syncToken is invalidated; fall back to full 14-day window.
  if (eventsRes.status === 410 && storedToken.sync_token) {
    eventsRes = await fetch(buildQuery(null), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }

  const eventsJson = (await eventsRes.json()) as GoogleCalendarListResponse;
  if (!eventsRes.ok) {
    return jsonResponse(
      {
        error:
          eventsJson.error?.message ?? 'Failed to fetch Google Calendar events.',
      },
      502,
    );
  }

  const syncedAt = new Date().toISOString();
  const items = eventsJson.items ?? [];
  const cancelledIds: string[] = [];
  const upsertRows: {
    user_id: string;
    external_event_id: string;
    title: string;
    start_time: string;
    end_time: string;
    source_type: 'google_calendar';
    synced_at: string;
  }[] = [];

  for (const item of items) {
    if (!item.id) {
      continue;
    }
    if (item.status === 'cancelled') {
      cancelledIds.push(item.id);
      continue;
    }

    const startIso = toIsoBoundary(item.start, false);
    const endIso = toIsoBoundary(item.end, true);
    if (!startIso || !endIso || endIso <= startIso) {
      continue;
    }

    upsertRows.push({
      user_id: user.id,
      external_event_id: item.id,
      title: (item.summary ?? '').trim() || '(Untitled Event)',
      start_time: startIso,
      end_time: endIso,
      source_type: 'google_calendar',
      synced_at: syncedAt,
    });
  }

  if (cancelledIds.length > 0) {
    await adminClient
      .from('calendar_blocks')
      .delete()
      .eq('user_id', user.id)
      .in('external_event_id', cancelledIds);
  }

  if (upsertRows.length > 0) {
    const { error: upsertBlockError } = await adminClient
      .from('calendar_blocks')
      .upsert(upsertRows, { onConflict: 'user_id,external_event_id' });

    if (upsertBlockError) {
      return jsonResponse({ error: upsertBlockError.message }, 500);
    }
  }

  await adminClient
    .from('oauth_tokens')
    .update({
      sync_token: eventsJson.nextSyncToken ?? storedToken.sync_token,
      last_synced_at: syncedAt,
    })
    .eq('user_id', user.id);

  return jsonResponse({
    configured: true,
    connected: true,
    syncedCount: upsertRows.length,
    removedCount: cancelledIds.length,
    last_synced_at: syncedAt,
  });
});
