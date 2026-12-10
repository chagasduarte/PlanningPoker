import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { takeReturnTo } from './lib/storage';

const auth = vi.hoisted(() => ({ value: { account: null as unknown, loading: false } }));
vi.mock('./auth', () => ({ useAuth: () => auth.value }));
vi.mock('./pages/Home', () => ({ default: () => <div>HOME</div> }));
vi.mock('./pages/Lobby', () => ({ default: () => <div>LOBBY</div> }));
vi.mock('./pages/Room', () => ({ default: () => <div>ROOM</div> }));
vi.mock('./pages/AuthCallback', () => ({ default: () => <div>CALLBACK</div> }));

const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

describe('App', () => {
  it('rotas públicas', () => {
    auth.value = { account: null, loading: false };
    at('/');
    expect(screen.getByText('HOME')).toBeInTheDocument();
  });

  it('/login/callback renderiza AuthCallback', () => {
    at('/login/callback');
    expect(screen.getByText('CALLBACK')).toBeInTheDocument();
  });

  it('deslogado em rota protegida: volta para / e guarda o destino', () => {
    auth.value = { account: null, loading: false };
    at('/room/abc');
    expect(screen.getByText('HOME')).toBeInTheDocument();
    expect(takeReturnTo()).toBe('/room/abc');
  });

  it('carregando: não renderiza nada nem redireciona', () => {
    auth.value = { account: null, loading: true };
    const { container } = at('/lobby');
    expect(container).toBeEmptyDOMElement();
    expect(takeReturnTo()).toBeNull();
  });

  it('logado acessa /lobby e /room/:id', () => {
    auth.value = { account: { id: '1' }, loading: false };
    at('/lobby');
    expect(screen.getByText('LOBBY')).toBeInTheDocument();
  });

  it('logado acessa a sala', () => {
    auth.value = { account: { id: '1' }, loading: false };
    at('/room/x');
    expect(screen.getByText('ROOM')).toBeInTheDocument();
  });

  it('rota desconhecida redireciona para /', () => {
    auth.value = { account: null, loading: false };
    at('/qualquer/coisa');
    expect(screen.getByText('HOME')).toBeInTheDocument();
  });
});
