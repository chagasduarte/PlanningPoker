import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Coord, Role, User } from '../types';
import { SERVER_URL } from '../lib/api';
import { getToken } from '../lib/storage';

interface Handlers {
  onReveal: (users: User[]) => void;
  onReset: () => void;
  onThrowBall: (coord: Coord) => void;
  onUnauthorized: () => void;
  onJoinError: (error: string) => void;
  onRoomClosed: () => void;
}

/**
 * Gerencia a conexão socket.io da sala. A conexão vive enquanto o componente
 * estiver montado; ao desmontar (ex.: logout) o socket é desconectado e o
 * servidor remove o usuário da sala.
 */
export function useRoom(roomId: string, password: string | undefined, role: Role, handlers: Handlers) {
  const socketRef = useRef<Socket | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [revealed, setRevealed] = useState(false);

  // Mantém sempre os handlers mais recentes sem reconectar o socket.
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const usersRef = useRef<User[]>([]);

  useEffect(() => {
    const socket = io(SERVER_URL, { auth: { token: getToken() } });
    socketRef.current = socket;

    socket.on('userInfo', (user: User) => setMe(user));
    socket.on('connect_error', (err) => {
      if (err.message === 'unauthorized') {
        socket.disconnect();
        handlersRef.current.onUnauthorized();
      }
    });
    socket.on('updateUsers', (list: User[]) => {
      usersRef.current = list;
      setUsers(list);
    });
    socket.on('init', (isRevealed: boolean) => setRevealed(isRevealed));
    socket.on('revealCards', () => {
      setRevealed(true);
      handlersRef.current.onReveal(usersRef.current);
    });
    socket.on('resetCards', () => {
      setRevealed(false);
      handlersRef.current.onReset();
    });
    socket.on('throwBalls', (coord: Coord) => handlersRef.current.onThrowBall(coord));

    // Roda também em reconexões, para o usuário voltar à sala.
    socket.on('connect', () => {
      socket.emit('join', { roomId, role, password }, (res: { ok: boolean; error?: string }) => {
        if (!res.ok) {
          socket.disconnect();
          handlersRef.current.onJoinError(res.error ?? 'server_error');
        }
      });
    });
    socket.on('roomClosed', () => {
      socket.disconnect();
      handlersRef.current.onRoomClosed();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // Sala, senha e papel só valem na entrada; mudar a sala remonta o componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vote = useCallback((card: string) => {
    if (me) socketRef.current?.emit('vote', { id: me.id, card });
  }, [me]);

  const reveal = useCallback(() => socketRef.current?.emit('reveal'), []);
  const reset = useCallback(() => socketRef.current?.emit('reset'), []);
  const throwBall = useCallback((coord: Coord) => socketRef.current?.emit('throwBall', coord), []);

  return { me, users, revealed, vote, reveal, reset, throwBall };
}
