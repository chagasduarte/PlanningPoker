import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { RoomInfo } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import { clearRoomPassword, getRoomPassword, saveRoomPassword } from '../lib/storage';
import RoomView from './RoomView';

const JOIN_ERRORS: Record<string, string> = {
  wrong_password: 'Senha incorreta.',
  not_found: 'Esta sala não existe mais.',
  server_error: 'Erro no servidor. Tente novamente.',
};

type Load = { state: 'loading' } | { state: 'notfound' } | { state: 'error' } | { state: 'ready'; room: RoomInfo };

/** Carrega a sala, pede a senha se for privada e então monta a partida. */
export default function Room() {
  const { roomId = '' } = useParams();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [password, setPassword] = useState<string | undefined>(() => getRoomPassword(roomId));
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'loading' });
    apiFetch<RoomInfo>(`/rooms/${roomId}`)
      .then((room) => !cancelled && setLoad({ state: 'ready', room }))
      .catch((e) => !cancelled && setLoad({ state: e instanceof ApiError && e.status === 404 ? 'notfound' : 'error' }));
    return () => {
      cancelled = true;
    };
  }, [roomId]);

  if (load.state === 'loading') {
    return <div className="loading"><div className="spinner" role="status" aria-label="Carregando sala" /></div>;
  }
  if (load.state !== 'ready') {
    return (
      <div className="center-card">
        <div className="panel">
          <div className="icon" aria-hidden="true">{load.state === 'notfound' ? '🔍' : '⚠️'}</div>
          <p>{load.state === 'notfound' ? 'Sala não encontrada.' : 'Não foi possível carregar a sala.'}</p>
          <Link to="/lobby" className="btn btn-primary">Voltar às salas</Link>
        </div>
      </div>
    );
  }

  const { room } = load;
  const needsPassword = !room.isPublic && !room.isOwner;

  if (needsPassword && password === undefined) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      saveRoomPassword(room.id, input);
      setError(null);
      setPassword(input);
    };
    return (
      <div className="center-card">
        <form onSubmit={submit} className="panel d-flex flex-column gap-2">
          <div className="icon" aria-hidden="true">🔒</div>
          <h1 className="h5 m-0">{room.name}</h1>
          <p className="muted small mb-2">Sala privada de {room.ownerName}. Informe a senha para entrar.</p>
          {error && <div className="alert alert-warning py-2 mb-0" role="alert">{error}</div>}
          <input
            type="password"
            autoFocus
            className="form-control"
            placeholder="Senha"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button className="btn btn-primary" disabled={!input}>Entrar</button>
          <Link to="/lobby" className="btn btn-ghost">Voltar</Link>
        </form>
      </div>
    );
  }

  const onJoinError = (code: string) => {
    if (code === 'wrong_password') {
      clearRoomPassword(room.id);
      setInput('');
      setPassword(undefined);
    }
    setError(JOIN_ERRORS[code] ?? 'Não foi possível entrar na sala.');
    if (code !== 'wrong_password') setLoad({ state: code === 'not_found' ? 'notfound' : 'error' });
  };

  return <RoomView key={`${room.id}:${password ?? ''}`} room={room} password={password} onJoinError={onJoinError} />;
}
