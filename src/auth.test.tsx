import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { AuthProvider, useAuth } from './auth';
import { getToken, saveToken } from './lib/storage';
import { jsonResponse } from './test/utils';

const ACCOUNT = { id: '1', name: 'Ana', email: 'a@x', avatarUrl: null, provider: 'google' };
const fetchMock = vi.fn();
let ctx: ReturnType<typeof useAuth>;

function Probe() {
  ctx = useAuth();
  return <div data-testid="s">{ctx.loading ? 'loading' : ctx.account ? ctx.account.name : 'anon'}</div>;
}
const mount = () => render(<AuthProvider><Probe /></AuthProvider>);
const state = () => screen.getByTestId('s').textContent;

beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });

describe('AuthProvider', () => {
  it('sem token: fica deslogado sem chamar a API', async () => {
    mount();
    await waitFor(() => expect(state()).toBe('anon'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('com token válido: carrega o perfil (começa em loading)', async () => {
    saveToken('tok');
    fetchMock.mockResolvedValue(jsonResponse(ACCOUNT));
    mount();
    expect(state()).toBe('loading');
    await waitFor(() => expect(state()).toBe('Ana'));
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3000/auth/me/profile', { headers: { Authorization: 'Bearer tok' } });
  });

  it('401 limpa o token e volta a deslogado', async () => {
    saveToken('velho');
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    mount();
    await waitFor(() => expect(state()).toBe('anon'));
    expect(getToken()).toBeNull();
  });

  it('falha de rede também desloga', async () => {
    saveToken('tok');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    mount();
    await waitFor(() => expect(state()).toBe('anon'));
    expect(getToken()).toBeNull();
  });

  it('login salva o token e busca o perfil', async () => {
    mount();
    await waitFor(() => expect(state()).toBe('anon'));
    fetchMock.mockResolvedValue(jsonResponse(ACCOUNT));
    act(() => ctx.login('novo'));
    expect(getToken()).toBe('novo');
    await waitFor(() => expect(state()).toBe('Ana'));
  });

  it('logout avisa o servidor, limpa o token e desloga', async () => {
    saveToken('tok');
    fetchMock.mockResolvedValue(jsonResponse(ACCOUNT));
    mount();
    await waitFor(() => expect(state()).toBe('Ana'));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await act(() => ctx.logout());
    expect(fetchMock).toHaveBeenLastCalledWith('http://localhost:3000/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer tok' } });
    expect(getToken()).toBeNull();
    await waitFor(() => expect(state()).toBe('anon'));
  });

  it('logout funciona mesmo se o servidor estiver fora do ar', async () => {
    saveToken('tok');
    fetchMock.mockResolvedValue(jsonResponse(ACCOUNT));
    mount();
    await waitFor(() => expect(state()).toBe('Ana'));
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await act(() => ctx.logout());
    expect(getToken()).toBeNull();
    await waitFor(() => expect(state()).toBe('anon'));
  });

  it('logout sem token não chama a API', async () => {
    mount();
    await waitFor(() => expect(state()).toBe('anon'));
    await act(() => ctx.logout());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('useAuth', () => {
  it('lança fora do AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow('useAuth fora do AuthProvider');
  });
});
