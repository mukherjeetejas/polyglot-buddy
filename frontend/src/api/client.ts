import { useAuth } from '@/store/auth';
import type { ApiErrorBody } from '@/types/api';

export const API_BASE_URL: string = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8080/api/v1'
).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly path: string;
  readonly fieldErrors: Record<string, string>;

  constructor(body: Partial<ApiErrorBody> & { status: number }) {
    super(body.message || defaultMessage(body.status));
    this.name = 'ApiError';
    this.status = body.status;
    this.code = body.error || codeFor(body.status);
    this.path = body.path || '';
    this.fieldErrors = body.fieldErrors || {};
  }
}

function codeFor(status: number): string {
  switch (status) {
    case 400: return 'VALIDATION_FAILED';
    case 401: return 'UNAUTHORIZED';
    case 403: return 'FORBIDDEN';
    case 404: return 'NOT_FOUND';
    case 409: return 'CONFLICT';
    case 429: return 'RATE_LIMITED';
    default: return status === 0 ? 'NETWORK' : 'INTERNAL';
  }
}

function defaultMessage(status: number): string {
  if (status === 0) return 'Could not reach the Wortweg server. Is it running?';
  if (status === 429) return 'Too many attempts. Please wait a minute and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again.';
  return 'Request failed.';
}

/** Parse any non-2xx response into an ApiError, tolerating non-JSON bodies. */
export async function parseError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    const text = await res.text();
    if (text) body = JSON.parse(text) as Partial<ApiErrorBody>;
  } catch {
    /* non-JSON error body */
  }
  return new ApiError({ ...body, status: res.status });
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function buildUrl(path: string, query?: Query): string {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

let redirecting = false;
function handleUnauthorized() {
  useAuth.getState().logout();
  if (typeof window === 'undefined' || redirecting) return;
  const here = window.location.pathname;
  if (here.startsWith('/login') || here.startsWith('/register') || here === '/') return;
  redirecting = true;
  const next = encodeURIComponent(here + window.location.search);
  window.location.assign(`/login?next=${next}`);
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Skip the global 401 → logout redirect (used by the auth forms). */
  noAuthRedirect?: boolean;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = useAuth.getState().token;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError({ status: 0 });
  }

  if (!res.ok) {
    const err = await parseError(res);
    if (res.status === 401 && !opts.noAuthRedirect) handleUnauthorized();
    throw err;
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
