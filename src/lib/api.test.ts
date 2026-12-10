import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, ApiError, SERVER_URL } from './api';
import { saveToken } from './storage';
import { jsonResponse } from '../test/utils';

const fetchMock = vi.fn();
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); saveToken('tok'); });
afterEach(() => { fetchMock.mockReset(); vi.unstubAllGlobals(); });

it('SERVER_URL aponta para a API local em dev, sem barra final', () => {
  expect(SERVER_URL).toBe('http://localhost:3000');
});

describe('apiFetch', () => {
  it('GET envia Bearer e não envia Content-Type/body', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: 1 }));
    expect(await apiFetch('/rooms')).toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${SERVER_URL}/rooms`);
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
    expect(init.body).toBeUndefined();
  });

  it('POST serializa o body em JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 'r' }, 201));
    await apiFetch('/rooms', { method: 'POST', body: { name: 'S' } });
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"name":"S"}');
  });

  it('204 resolve undefined', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await apiFetch('/rooms/x', { method: 'DELETE' })).toBeUndefined();
  });

  it('erro com código do servidor vira ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'invalid_name' }, 400));
    const err = (await apiFetch('/rooms').catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.code).toBe('invalid_name');
    expect(err.message).toBe('invalid_name');
  });

  it('erro sem JSON usa request_failed', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 502 }));
    const err = (await apiFetch('/rooms').catch((e: unknown) => e)) as ApiError;
    expect(err).toMatchObject({ status: 502, code: 'request_failed' });
  });

  it('erro de rede propaga', async () => {
    fetchMock.mockRejectedValue(new TypeError('network'));
    await expect(apiFetch('/rooms')).rejects.toThrow('network');
  });
});
