import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRoom } from './useRoom';
import { saveToken } from '../lib/storage';
import type { User } from '../types';

type Listener = (...args: any[]) => void;
class FakeSocket {
  listeners = new Map<string, Listener>();
  emit = vi.fn();
  disconnect = vi.fn();
  on(ev: string, fn: Listener) { this.listeners.set(ev, fn); return this; }
  fire(ev: string, ...args: unknown[]) { act(() => { this.listeners.get(ev)!(...args); }); }
}
let socket: FakeSocket;
const ioMock = vi.fn();
vi.mock('socket.io-client', () => ({ io: (...a: unknown[]) => { ioMock(...a); return socket; } }));

const handlers = () => ({
  onReveal: vi.fn(), onReset: vi.fn(), onThrowBall: vi.fn(),
  onUnauthorized: vi.fn(), onJoinError: vi.fn(), onRoomClosed: vi.fn(),
});
const me: User = { id: 's1', name: 'Ana', role: 'voter' };

beforeEach(() => { socket = new FakeSocket(); ioMock.mockClear(); saveToken('tok'); });

describe('useRoom', () => {
  it('conecta com o token e não reconecta ao re-renderizar', () => {
    const { rerender } = renderHook(() => useRoom('r1', undefined, 'voter', handlers()));
    expect(ioMock).toHaveBeenCalledWith('http://localhost:3000', { auth: { token: 'tok' } });
    rerender();
    expect(ioMock).toHaveBeenCalledTimes(1);
  });

  it('emite join ao conectar (e a cada reconexão)', () => {
    renderHook(() => useRoom('r1', 'pw', 'observer', handlers()));
    socket.fire('connect');
    socket.fire('connect');
    expect(socket.emit).toHaveBeenCalledTimes(2);
    expect(socket.emit).toHaveBeenCalledWith('join', { roomId: 'r1', role: 'observer', password: 'pw' }, expect.any(Function));
  });

  it('join ok não dispara erro; falha desconecta e informa o código', () => {
    const h = handlers();
    renderHook(() => useRoom('r1', undefined, 'voter', h));
    socket.fire('connect');
    const ack = socket.emit.mock.calls[0][2];
    ack({ ok: true });
    expect(h.onJoinError).not.toHaveBeenCalled();
    ack({ ok: false, error: 'wrong_password' });
    expect(socket.disconnect).toHaveBeenCalled();
    expect(h.onJoinError).toHaveBeenCalledWith('wrong_password');
    ack({ ok: false });
    expect(h.onJoinError).toHaveBeenLastCalledWith('server_error');
  });

  it('userInfo, updateUsers e init atualizam o estado', () => {
    const { result } = renderHook(() => useRoom('r1', undefined, 'voter', handlers()));
    expect(result.current).toMatchObject({ me: null, users: [], revealed: false });
    socket.fire('userInfo', me);
    socket.fire('updateUsers', [me]);
    socket.fire('init', true);
    expect(result.current.me).toEqual(me);
    expect(result.current.users).toEqual([me]);
    expect(result.current.revealed).toBe(true);
  });

  it('revealCards marca revelado e entrega os usuários mais recentes ao handler', () => {
    const h = handlers();
    const { result } = renderHook(() => useRoom('r1', undefined, 'voter', h));
    const list = [{ ...me, card: 'P' }];
    socket.fire('updateUsers', list);
    socket.fire('revealCards');
    expect(result.current.revealed).toBe(true);
    expect(h.onReveal).toHaveBeenCalledWith(list);
  });

  it('resetCards desmarca revelado e chama onReset', () => {
    const h = handlers();
    const { result } = renderHook(() => useRoom('r1', undefined, 'voter', h));
    socket.fire('init', true);
    socket.fire('resetCards');
    expect(result.current.revealed).toBe(false);
    expect(h.onReset).toHaveBeenCalled();
  });

  it('throwBalls repassa a coordenada', () => {
    const h = handlers();
    renderHook(() => useRoom('r1', undefined, 'voter', h));
    socket.fire('throwBalls', { x: 1, y: 2 });
    expect(h.onThrowBall).toHaveBeenCalledWith({ x: 1, y: 2 });
  });

  it('usa os handlers mais recentes sem reconectar', () => {
    const first = handlers(); const second = handlers();
    const { rerender } = renderHook(({ h }) => useRoom('r1', undefined, 'voter', h), { initialProps: { h: first } });
    rerender({ h: second });
    socket.fire('resetCards');
    expect(first.onReset).not.toHaveBeenCalled();
    expect(second.onReset).toHaveBeenCalled();
  });

  it('connect_error "unauthorized" desconecta e avisa; outros erros são ignorados', () => {
    const h = handlers();
    renderHook(() => useRoom('r1', undefined, 'voter', h));
    socket.fire('connect_error', new Error('timeout'));
    expect(h.onUnauthorized).not.toHaveBeenCalled();
    socket.fire('connect_error', new Error('unauthorized'));
    expect(socket.disconnect).toHaveBeenCalled();
    expect(h.onUnauthorized).toHaveBeenCalled();
  });

  it('roomClosed desconecta e avisa', () => {
    const h = handlers();
    renderHook(() => useRoom('r1', undefined, 'voter', h));
    socket.fire('roomClosed');
    expect(socket.disconnect).toHaveBeenCalled();
    expect(h.onRoomClosed).toHaveBeenCalled();
  });

  it('vote só emite depois de conhecer o usuário', () => {
    const { result } = renderHook(() => useRoom('r1', undefined, 'voter', handlers()));
    act(() => result.current.vote('P'));
    expect(socket.emit).not.toHaveBeenCalled();
    socket.fire('userInfo', me);
    act(() => result.current.vote('P'));
    expect(socket.emit).toHaveBeenCalledWith('vote', { id: 's1', card: 'P' });
  });

  it('reveal, reset e throwBall emitem os eventos', () => {
    const { result } = renderHook(() => useRoom('r1', undefined, 'voter', handlers()));
    act(() => { result.current.reveal(); result.current.reset(); result.current.throwBall({ x: 5, y: 6 }); });
    expect(socket.emit).toHaveBeenCalledWith('reveal');
    expect(socket.emit).toHaveBeenCalledWith('reset');
    expect(socket.emit).toHaveBeenCalledWith('throwBall', { x: 5, y: 6 });
  });

  it('desmontar desconecta o socket', () => {
    const { unmount } = renderHook(() => useRoom('r1', undefined, 'voter', handlers()));
    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
  });
});
