import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, buildUrl } from './client';
import { useAuth } from '@/store/auth';

afterEach(() => {
  vi.restoreAllMocks();
  useAuth.getState().logout();
});

describe('buildUrl', () => {
  it('drops empty query values', () => {
    expect(buildUrl('/content/words', { level: undefined })).toMatch(/\/content\/words$/);
    expect(buildUrl('/vocab/session', { size: 20, focus: 'WEAK', level: '' })).toMatch(/\/vocab\/session\?size=20&focus=WEAK$/);
  });
});

describe('api()', () => {
  it('attaches the JWT and parses JSON', async () => {
    useAuth.getState().setAuth('tok', { id: 'u', email: 'e', displayName: 'd', createdAt: '', settings: { timezone: 'UTC', speechRate: 1, voiceName: null, theme: 'system', reminderTime: null } });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: 1 }), { status: 200 }));
    await expect(api('/me')).resolves.toEqual({ ok: 1 });
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok');
  });

  it('parses the contract error format into ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ status: 409, error: 'EMAIL_TAKEN', message: 'Taken', path: '/api/v1/auth/register', timestamp: 'x', fieldErrors: { email: 'is already registered' } }),
        { status: 409 },
      ),
    );
    const err = await api<never>('/auth/register', { method: 'POST', body: {}, noAuthRedirect: true }).catch((e: ApiError) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('EMAIL_TAKEN');
    expect(err.message).toBe('Taken');
    expect(err.fieldErrors.email).toBe('is already registered');
  });

  it('clears auth on 401', async () => {
    useAuth.getState().setAuth('tok', null as never);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 401 }));
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, pathname: '/app', search: '', assign } as Location);
    await expect(api('/me')).rejects.toBeInstanceOf(ApiError);
    expect(useAuth.getState().token).toBeNull();
    expect(assign).toHaveBeenCalledWith('/login?next=%2Fapp');
  });

  it('maps network failures to a readable error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const err = await api<never>('/content/version').catch((e: ApiError) => e);
    expect(err.status).toBe(0);
    expect(err.message).toMatch(/Could not reach/);
  });
});
