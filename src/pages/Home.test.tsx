import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Home from './Home';
import { loadRole } from '../lib/storage';
import { jsonResponse, renderAt } from '../test/utils';

const auth = vi.hoisted(() => ({ value: {} as any }));
vi.mock('../auth', () => ({ useAuth: () => auth.value }));
const fetchMock = vi.fn();
const logout = vi.fn();
const ACCOUNT = { id: '1', name: 'Ana', avatarUrl: 'http://img/a.png' };

beforeEach(() => {
  fetchMock.mockReset(); logout.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockResolvedValue(jsonResponse(['google', 'github']));
  auth.value = { account: null, loading: false, logout };
});
const show = (entry = '/') => renderAt(<Home />, { path: '/', entry });

describe('Home deslogado', () => {
  it('lista os provedores do servidor com links de login', async () => {
    show();
    const g = await screen.findByRole('link', { name: 'Entrar com Google' });
    expect(g).toHaveAttribute('href', 'http://localhost:3000/auth/google');
    expect(screen.getByRole('link', { name: 'Entrar com GitHub' })).toHaveAttribute('href', 'http://localhost:3000/auth/github');
  });

  it('provedor desconhecido usa o próprio nome', async () => {
    fetchMock.mockResolvedValue(jsonResponse(['gitlab']));
    show();
    expect(await screen.findByRole('link', { name: 'gitlab' })).toBeInTheDocument();
  });

  it('avisa quando não há provedores ou a API falha', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const { unmount } = show();
    expect(await screen.findByText(/Nenhum provedor de login/)).toBeInTheDocument();
    unmount();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    show();
    expect(await screen.findByText(/Nenhum provedor de login/)).toBeInTheDocument();
  });

  it.each([
    ['access_denied', 'Login cancelado.'],
    ['invalid_state', /Sessão de login inválida/],
    ['oauth_failed', /Não foi possível concluir o login/],
    ['provider_disabled', /não está disponível/],
    ['outro', 'Erro ao entrar.'],
  ])('mostra o erro de OAuth %s', async (code, text) => {
    show(`/?authError=${code}`);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('não mostra nada enquanto carrega a sessão', () => {
    auth.value = { account: null, loading: true, logout };
    show();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('Home logado', () => {
  beforeEach(() => { auth.value = { account: ACCOUNT, loading: false, logout }; });

  it('mostra o usuário e sair chama logout', async () => {
    show();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'sair' }));
    expect(logout).toHaveBeenCalled();
  });

  it('papel padrão é votante; selecionar observador marca aria-checked', async () => {
    show();
    const [voter, observer] = screen.getAllByRole('radio');
    expect(voter).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(observer);
    expect(observer).toHaveAttribute('aria-checked', 'true');
    expect(voter).toHaveAttribute('aria-checked', 'false');
  });

  it('teclado (Enter e espaço) seleciona o papel', async () => {
    show();
    const [voter, observer] = screen.getAllByRole('radio');
    observer.focus();
    await userEvent.keyboard('{Enter}');
    expect(observer).toHaveAttribute('aria-checked', 'true');
    voter.focus();
    await userEvent.keyboard(' ');
    expect(voter).toHaveAttribute('aria-checked', 'true');
  });

  it('lembra o papel salvo', () => {
    localStorage.setItem('poker-role', 'observer');
    show();
    expect(screen.getAllByRole('radio')[1]).toHaveAttribute('aria-checked', 'true');
  });

  it('Continuar salva o papel, registra o evento e vai ao lobby', async () => {
    window.gtag = vi.fn();
    show();
    await userEvent.click(screen.getAllByRole('radio')[1]);
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(loadRole()).toBe('observer');
    expect(window.gtag).toHaveBeenCalledWith('event', 'Entrar', { type: 'observer' });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/lobby'));
    delete window.gtag;
  });

  it('sem avatar não renderiza a imagem', () => {
    auth.value = { account: { ...ACCOUNT, avatarUrl: null }, loading: false, logout };
    const { container } = show();
    expect(container.querySelector('img.rounded-circle')).toBeNull();
  });
});
