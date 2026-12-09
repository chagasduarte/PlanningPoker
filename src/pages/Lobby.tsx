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

const CREATE_ERRORS: Record<string, string> = {
  invalid_name: 'Informe um nome de até 60 caracteres.',
  invalid_password: 'Salas privadas exigem senha de 4 a 100 caracteres.',
};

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
      setCreateError(CREATE_ERRORS[(err as ApiError).code] ?? 'Não foi possível criar a sala.');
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
            <input type="password" className="form-control" placeholder="Senha (mín. 4 caracteres)" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
          {createError && <div className="alert alert-warning py-2 mb-0">{createError}</div>}
          <button className="btn btn-primary" disabled={creating || !name.trim()}>Criar e entrar</button>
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
