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
    <li className="list-group-item d-flex justify-content-between align-items-center">
      <div>
        <strong>{room.isPublic ? '' : '🔒 '}{room.name}</strong>
        <div className="small text-muted">por {room.ownerName} · {room.online} online</div>
      </div>
      <div className="d-flex gap-2">
        {onDelete && (
          <button className="btn btn-outline-danger btn-sm" onClick={onDelete}>apagar</button>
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
    <div className="home">
      <div className="container py-4" style={{ maxWidth: 720 }}>
        <div className="d-flex justify-content-between align-items-center text-white mb-4">
          <h3 className="m-0">Salas</h3>
          <div className="d-flex align-items-center gap-2">
            <span>{account?.name}</span>
            <Link to="/" className="btn btn-outline-light btn-sm">perfil</Link>
            <button className="btn btn-outline-light btn-sm" onClick={logout}>logout</button>
          </div>
        </div>

        <form onSubmit={create} className="card card-body mb-4 gap-2">
          <h5 className="m-0">Criar sala</h5>
          <input className="form-control" placeholder="Nome da sala" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="d-flex gap-3">
            <label><input type="radio" checked={isPublic} onChange={() => setIsPublic(true)} /> Pública</label>
            <label><input type="radio" checked={!isPublic} onChange={() => setIsPublic(false)} /> Privada (com senha)</label>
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
          {createError && <div className="alert alert-warning py-2 mb-0">{createError}</div>}
          <button className="btn btn-primary" disabled={creating}>{creating ? 'Criando…' : 'Criar e entrar'}</button>
        </form>

        <form onSubmit={joinByCode} className="input-group mb-4">
          <input className="form-control" placeholder="Código ou link de uma sala" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-light" disabled={!code.trim()}>Entrar</button>
        </form>

        {loadError && <div className="alert alert-danger">Não foi possível carregar as salas.</div>}
        {rooms && (
          <>
            <h5 className="text-white">Minhas salas</h5>
            <ul className="list-group mb-4">
              {rooms.mine.length === 0 && <li className="list-group-item text-muted">Você ainda não criou salas.</li>}
              {rooms.mine.map((r) => <RoomRow key={r.id} room={r} onDelete={() => remove(r)} />)}
            </ul>
            <h5 className="text-white">Salas públicas</h5>
            <ul className="list-group">
              {rooms.public.length === 0 && <li className="list-group-item text-muted">Nenhuma sala pública no momento.</li>}
              {rooms.public.map((r) => <RoomRow key={r.id} room={r} />)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
