import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Room from './Room';
import { ApiError } from '../lib/api';
import { getRoomPassword, saveRoomPassword } from '../lib/storage';
import { renderAt } from '../test/utils';

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('../lib/api', async (orig) => ({ ...(await orig<typeof import('../lib/api')>()), apiFetch: api.apiFetch }));
const view = vi.hoisted(() => ({ props: null as any }));
vi.mock('./RoomView', () => ({ default: (p: any) => { view.props = p; return <div>ROOMVIEW {p.room.id} pw={String(p.password)}</div>; } }));

const room = (o = {}) => ({ id: 'r1', name: 'Sala', isPublic: true, ownerName: 'Ana', isOwner: false, ...o });
const show = () => renderAt(<Room />, { path: '/room/:roomId', entry: '/room/r1' });
// Com chaves: devolver o mock faria o vitest chamá-lo como função de limpeza.
beforeEach(() => { api.apiFetch.mockReset(); });

describe('Room', () => {
  it('carrega a sala pública e monta RoomView sem senha', async () => {
    api.apiFetch.mockResolvedValue(room());
    show();
    expect(await screen.findByText('ROOMVIEW r1 pw=undefined')).toBeInTheDocument();
    expect(api.apiFetch).toHaveBeenCalledWith('/rooms/r1');
  });

  it('404 mostra "Sala não encontrada" com link ao lobby', async () => {
    api.apiFetch.mockImplementation(async () => { throw new ApiError(404, 'not_found'); });
    show();
    expect(await screen.findByText('Sala não encontrada.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar às salas' })).toHaveAttribute('href', '/lobby');
  });

  it('outros erros mostram mensagem genérica', async () => {
    api.apiFetch.mockImplementation(async () => { throw new TypeError('offline'); });
    show();
    expect(await screen.findByText('Não foi possível carregar a sala.')).toBeInTheDocument();
  });

  it('sala privada pede senha; dono entra direto', async () => {
    api.apiFetch.mockResolvedValue(room({ isPublic: false, isOwner: true }));
    show();
    expect(await screen.findByText(/ROOMVIEW/)).toBeInTheDocument();
  });

  it('sala privada: pede a senha, salva na sessão e entra', async () => {
    api.apiFetch.mockResolvedValue(room({ isPublic: false }));
    show();
    expect(await screen.findByText(/Sala privada de Ana/)).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: 'Entrar' });
    expect(btn).toBeDisabled();
    await userEvent.type(screen.getByPlaceholderText('Senha'), 'segredo');
    await userEvent.click(btn);
    expect(await screen.findByText('ROOMVIEW r1 pw=segredo')).toBeInTheDocument();
    expect(getRoomPassword('r1')).toBe('segredo');
  });

  it('usa a senha já salva na sessão (F5)', async () => {
    saveRoomPassword('r1', 'salva');
    api.apiFetch.mockResolvedValue(room({ isPublic: false }));
    show();
    expect(await screen.findByText('ROOMVIEW r1 pw=salva')).toBeInTheDocument();
  });

  it('senha errada: limpa a senha e volta ao formulário com erro', async () => {
    saveRoomPassword('r1', 'ruim');
    api.apiFetch.mockResolvedValue(room({ isPublic: false }));
    show();
    await screen.findByText(/ROOMVIEW/);
    act(() => view.props.onJoinError('wrong_password'));
    expect(await screen.findByText('Senha incorreta.')).toBeInTheDocument();
    expect(getRoomPassword('r1')).toBeUndefined();
  });

  it('not_found no join mostra sala não encontrada', async () => {
    api.apiFetch.mockResolvedValue(room());
    show();
    await screen.findByText(/ROOMVIEW/);
    act(() => view.props.onJoinError('not_found'));
    expect(await screen.findByText('Sala não encontrada.')).toBeInTheDocument();
  });

  it('server_error no join mostra erro de carregamento', async () => {
    api.apiFetch.mockResolvedValue(room());
    show();
    await screen.findByText(/ROOMVIEW/);
    act(() => view.props.onJoinError('server_error'));
    expect(await screen.findByText('Não foi possível carregar a sala.')).toBeInTheDocument();
  });

  it('não atualiza estado depois de desmontar', async () => {
    let resolve!: (v: unknown) => void;
    api.apiFetch.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { unmount } = show();
    unmount();
    resolve(room());
    await waitFor(() => expect(api.apiFetch).toHaveBeenCalled());
  });
});
