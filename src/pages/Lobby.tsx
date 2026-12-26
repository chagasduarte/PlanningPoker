import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RoomInfo } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import { saveRoomPassword } from '../lib/storage';
import { useAuth } from '../auth';

interface RoomList {
  public: RoomInfo[];
  mine: RoomInfo[];
}

const MIN_PASSWORD = 4;

const CREATE_ERRORS: Record<string, string> = {
  invalid_name: 'Informe um nome de até 60 caracteres.',
  invalid_password: `A senha deve ter de ${MIN_PASSWORD} a 100 caracteres.`,
  unauthorized: 'Sua sessão expirou. Faça login novamente.',
};

function describeCreateError(err: unknown): string {
  if (err instanceof ApiError) return CREATE_ERRORS[err.code] ?? `O servidor recusou a criação (${err.status}).`;
  return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
}

function RoomRow({ room, onDelete }: { room: RoomInfo; onDelete?: () => void }) {
  return (
    <li className="room-item">
      <div className="room-info">
        <strong className="room-name">{room.isPublic ? '' : '🔒 '}{room.name}</strong>
        <div className="room-meta">
          <span className={`dot ${room.online === 0 ? 'off' : ''}`} aria-hidden="true" />
          por {room.ownerName} · {room.online} online
        </div>
      </div>
      <div className="actions">
        {onDelete && (
          <button className="btn btn-danger-ghost btn-sm" onClick={onDelete}>apagar</button>
        )}
        <Link to={`/room/${room.id}`} className="btn btn-primary btn-sm">entrar</Link>
      </div>
    </li>
  );
}

export default function Lobby() {
  const navigate = useNavigate();
  const { account, logout } = useAuth();
  const [rooms, setRooms] = useState<RoomList | null>(null);
  const [loadError, setLoadError] = useState(false);

  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [password, setPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState('');

  const refresh = useCallback(() => {
    apiFetch<RoomList>('/rooms').then(setRooms).catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 10_000); // contagem online
    return () => clearInterval(id);
  }, [refresh]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    // Validação no cliente, com o motivo sempre visível.
    if (!name.trim()) return setCreateError('Informe um nome para a sala.');
    if (!isPublic && password.length < MIN_PASSWORD) {
      return setCreateError(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres (você digitou ${password.length}).`);
    }
    setCreating(true);
    setCreateError(null);
    try {
      const room = await apiFetch<RoomInfo>('/rooms', {
        method: 'POST',
        body: { name, isPublic, password: isPublic ? undefined : password },
      });
      if (!isPublic) saveRoomPassword(room.id, password);
      navigate(`/room/${room.id}`);
    } catch (err) {
      setCreateError(describeCreateError(err));
    } finally {
      setCreating(false);
    }
  };

  const remove = async (room: RoomInfo) => {
    if (!confirm(`Apagar a sala "${room.name}"? Quem estiver nela será removido.`)) return;
    await apiFetch(`/rooms/${room.id}`, { method: 'DELETE' }).catch(() => {});
    refresh();
  };

  const joinByCode = (e: FormEvent) => {
    e.preventDefault();
    // Aceita o código puro ou o link completo.
    const id = code.trim().split('/').filter(Boolean).pop();
    if (id) navigate(`/room/${id}`);
  };

  return (
    <div className="lobby">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Planning Poker">
          <img
            alt=""
            src="https://images.vexels.com/media/users/3/331657/isolated/preview/7c5aee42777eadcc524c1adfa3d811a2-pair-of-aces-and-poker-chips.png?width=1040"
          />
          Planning Poker
        </Link>
        <div className="topbar-user">
          {account?.avatarUrl ? (
            <img src={account.avatarUrl} alt="" className="rounded-circle" />
          ) : (
            <span className="avatar-fallback" aria-hidden="true">{account?.name?.charAt(0).toUpperCase()}</span>
          )}
          <span>{account?.name}</span>
          <Link to="/" className="btn btn-ghost btn-sm">perfil</Link>
          <button className="btn btn-ghost btn-sm" onClick={logout}>logout</button>
        </div>
      </header>

      <main className="lobby-main">
        <div className="lobby-side">
          <form onSubmit={create} className="panel d-flex flex-column gap-3">
            <h2 className="panel-title m-0">Criar sala</h2>
            <input
              className="form-control"
              placeholder="Nome da sala"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="visibility" role="group" aria-label="Visibilidade">
              <label className="seg"><input type="radio" name="visibility" checked={isPublic} onChange={() => setIsPublic(true)} /> Pública</label>
              <label className="seg"><input type="radio" name="visibility" checked={!isPublic} onChange={() => setIsPublic(false)} /> Privada (com senha)</label>
            </div>
            {!isPublic && (
              <input
                type="password"
                autoComplete="new-password"
                className="form-control"
                placeholder={`Senha (mín. ${MIN_PASSWORD} caracteres)`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            {createError && <div className="alert alert-warning py-2 mb-0" role="alert">{createError}</div>}
            <button className="btn btn-primary" disabled={creating}>{creating ? 'Criando…' : 'Criar e entrar'}</button>
          </form>

          <form onSubmit={joinByCode} className="panel d-flex flex-column gap-2">
            <h2 className="panel-title m-0">Tem um convite?</h2>
            <div className="input-group">
              <input
                className="form-control"
                placeholder="Código ou link"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button className="btn btn-ghost" disabled={!code.trim()}>Entrar</button>
            </div>
          </form>
        </div>

        <div>
          {loadError && <div className="alert alert-danger" role="alert">Não foi possível carregar as salas.</div>}
          {!rooms && !loadError && (
            <div className="loading py-5"><div className="spinner" role="status" aria-label="Carregando salas" /></div>
          )}
          {rooms && (
            <>
              <h2 className="section-title">Minhas salas</h2>
              <ul className="room-list">
                {rooms.mine.length === 0 && <li className="room-empty">Você ainda não criou salas.</li>}
                {rooms.mine.map((r) => <RoomRow key={r.id} room={r} onDelete={() => remove(r)} />)}
              </ul>
              <h2 className="section-title">Salas públicas</h2>
              <ul className="room-list">
                {rooms.public.length === 0 && <li className="room-empty">Nenhuma sala pública no momento.</li>}
                {rooms.public.map((r) => <RoomRow key={r.id} room={r} />)}
              </ul>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
