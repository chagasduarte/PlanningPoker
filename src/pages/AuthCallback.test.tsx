import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import AuthCallback from './AuthCallback';
import { saveReturnTo } from '../lib/storage';
import { renderAt } from '../test/utils';

const login = vi.hoisted(() => vi.fn());
vi.mock('../auth', () => ({ useAuth: () => ({ login }) }));
beforeEach(() => { login.mockClear(); window.location.hash = ''; });

describe('AuthCallback', () => {
  it('lê o token do fragmento, faz login e vai para /', async () => {
    window.location.hash = '#token=jwt.abc';
    renderAt(<AuthCallback />, { path: '/login/callback' });
    await waitFor(() => expect(login).toHaveBeenCalledWith('jwt.abc'));
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });

  it('volta ao destino salvo antes do login', async () => {
    saveReturnTo('/room/xyz');
    window.location.hash = '#token=t';
    renderAt(<AuthCallback />, { path: '/login/callback' });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/room/xyz'));
  });

  it('sem token redireciona para / sem logar', () => {
    renderAt(<AuthCallback />, { path: '/login/callback' });
    expect(login).not.toHaveBeenCalled();
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });
});
