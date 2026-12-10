import { clearAccessToken, emitUnauthorized, getAccessToken, setAccessToken } from './tokens';
import type { ApiMeta } from '@/types';

const DEFAULT_API_URL = 'http://localhost:4000/api/v1';
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiErrorBody {
  code?: string;
  message?: string;
  details?: unknown;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorBody;
  meta?: ApiMeta;
}

export type ApiBody = BodyInit | object | null | undefined;

export interface ApiOptions extends Omit<RequestInit, 'body'> {
  body?: ApiBody;
  /** Prevent the 401 refresh cycle (used internally by the refresh endpoint). */
  skipRefresh?: boolean;
}

export interface PagedResult<T> {
  data: T;
  meta?: ApiMeta;
}

function endpoint(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}/${path.replace(/^\/+/, '')}`;
}

function prepareBody(body: ApiBody): BodyInit | null | undefined {
  if (body === null || body === undefined) return body;
  if (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  ) {
    return body as BodyInit;
  }
  return JSON.stringify(body);
}

let refreshInFlight: Promise<boolean> | null = null;

/** Refresh using the httpOnly cookie. Concurrent 401s share a single refresh request. */
export function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const response = await fetch(endpoint('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        cache: 'no-store',
      });
      if (!response.ok) return false;
      const payload = (await response.json()) as Envelope<{ accessToken: string }>;
      if (!payload.success || !payload.data?.accessToken) return false;
      setAccessToken(payload.data.accessToken);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function requestRaw(path: string, options: ApiOptions = {}, retry = true): Promise<Response> {
  const { skipRefresh, body, headers: headerInit, ...rest } = options;
  const headers = new Headers(headerInit);
  const preparedBody = prepareBody(body);

  if (preparedBody !== undefined && preparedBody !== null && !(preparedBody instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(endpoint(path), {
    ...rest,
    body: preparedBody,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 401 && retry && !skipRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return requestRaw(path, options, false);
    clearAccessToken();
    emitUnauthorized();
  }
  return response;
}

function errorFromEnvelope(status: number, payload: Envelope<unknown> | null): ApiError {
  const code = payload?.error?.code ?? (status === 0 ? 'NETWORK_ERROR' : 'REQUEST_FAILED');
  const message = payload?.error?.message ?? `Request failed with status ${status || 'unknown'}`;
  return new ApiError(status, code, message, payload?.error?.details);
}

async function parseEnvelope<T>(response: Response): Promise<PagedResult<T>> {
  const text = await response.text();
  let payload: Envelope<T> | null = null;
  if (text) {
    try {
      payload = JSON.parse(text) as Envelope<T>;
    } catch {
      payload = null;
    }
  }
  if (!response.ok || !payload || payload.success === false) {
    throw errorFromEnvelope(response.status, payload as Envelope<unknown> | null);
  }
  if (payload.data === undefined) {
    throw new ApiError(response.status, 'EMPTY_RESPONSE', 'The API response did not contain any data');
  }
  return { data: payload.data, meta: payload.meta };
}

export const api = {
  async get<T>(path: string, options?: ApiOptions): Promise<T> {
    const result = await parseEnvelope<T>(await requestRaw(path, { ...options, method: 'GET' }));
    return result.data;
  },

  async getPaged<T>(path: string, options?: ApiOptions): Promise<PagedResult<T>> {
    return parseEnvelope<T>(await requestRaw(path, { ...options, method: 'GET' }));
  },

  async post<T>(path: string, body?: ApiBody, options?: ApiOptions): Promise<T> {
    const result = await parseEnvelope<T>(await requestRaw(path, { ...options, method: 'POST', body }));
    return result.data;
  },

  async put<T>(path: string, body?: ApiBody, options?: ApiOptions): Promise<T> {
    const result = await parseEnvelope<T>(await requestRaw(path, { ...options, method: 'PUT', body }));
    return result.data;
  },

  async delete<T>(path: string, options?: ApiOptions): Promise<T> {
    const result = await parseEnvelope<T>(await requestRaw(path, { ...options, method: 'DELETE' }));
    return result.data;
  },

  async download(path: string): Promise<{ blob: Blob; filename: string }> {
    const response = await requestRaw(path, { method: 'GET' });
    if (!response.ok) {
      const text = await response.text();
      let payload: Envelope<unknown> | null = null;
      try {
        payload = text ? (JSON.parse(text) as Envelope<unknown>) : null;
      } catch {
        payload = null;
      }
      throw errorFromEnvelope(response.status, payload);
    }
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return { blob: await response.blob(), filename: match?.[1] ?? 'download' };
  },
};

export function buildQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
