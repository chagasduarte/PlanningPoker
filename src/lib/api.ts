import { getToken } from './storage';

// Dev: API em localhost:3000. Produção: mesma origem do site (proxy reverso), salvo se VITE_SERVER_URL for definido.
export const SERVER_URL = (
  import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? 'http://localhost:3000' : window.location.origin)
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

/** fetch autenticado na API; lança ApiError em respostas não-2xx. */
export async function apiFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${SERVER_URL}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error ?? 'request_failed');
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
