import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Coord, RoomInfo, User } from '../types';
import { loadRole } from '../lib/storage';
import { useAuth } from '../auth';
import { trackEvent } from '../lib/analytics';
import { useRoom } from '../hooks/useRoom';
import { usePaperBalls } from '../hooks/usePaperBalls';
import { useConfetti } from '../hooks/useConfetti';
import UserCard from './UserCard';

const CARDS = [
  { value: 'PP', label: 'Muito pequeno' },
  { value: 'P', label: 'Pequeno' },
  { value: 'M', label: 'Médio' },
  { value: 'G', label: 'Grande' },
];

interface Props {
  room: RoomInfo;
  password?: string;
  onJoinError: (error: string) => void;
}

/** Distribuição dos votos revelados, do mais votado para o menos votado. */
function tally(voters: User[]) {
  const counts = new Map<string, number>();
  voters.forEach((u) => u.card && counts.set(u.card, (counts.get(u.card) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export default function RoomView({ room, password, onJoinError }: Props) {
  const navigate = useNavigate();
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const { logout: signOut } = useAuth();
  const [role] = useState(loadRole);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);

  const celebrateIfUnanimous = useConfetti();
  const { balls, throwBall: spawnBall } = usePaperBalls(gameAreaRef);

  const onReset = useCallback(() => {
    setSelectedCard(null);
  }, []);

  const { me, users, revealed, vote, reveal, reset, throwBall } = useRoom(room.id, password, role, {
    onReveal: celebrateIfUnanimous,
    onReset,
    onThrowBall: spawnBall,
    onUnauthorized: () => void signOut(),
    onJoinError,
    onRoomClosed: () => {
      alert('A sala foi encerrada pelo dono.');
      navigate('/lobby', { replace: true });
    },
  });

  const voters = useMemo(() => users.filter((u) => u.role === 'voter'), [users]);
  const voted = voters.filter((u) => u.card !== undefined);
  const allVoted = voters.length > 0 && voted.length === voters.length;
  const pending = voters.filter((u) => u.card === undefined);
  const results = useMemo(() => tally(voters), [voters]);
  const unanimous = results.length === 1 && voters.length > 1;

  const handleVote = (card: string) => {
    setSelectedCard(card);
    if (role === 'observer') return;
    vote(card);
    trackEvent('vote', { card });
  };

  const handleThrow = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const game = gameAreaRef.current!.getBoundingClientRect();
    const coord: Coord = {
      x: ((rect.left + rect.width / 2 - game.left) / game.width) * 100,
      y: ((rect.top + rect.height / 2 - game.top) / game.height) * 100,
    };
    throwBall(coord);
  };

  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/room/${room.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const leave = () => navigate('/lobby'); // desmontar a sala desconecta o socket
  const logout = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  // Sem limite de jogadores: metade em cima e metade embaixo da mesa.
  const half = Math.ceil(users.length / 2);
  const seats = (list: User[]) =>
    list.map((u) => (
      <UserCard key={u.id} user={u} revealed={revealed} isMe={u.id === me?.id} onThrow={handleThrow} />
    ));

  const pendingNames =
    pending.length <= 3
      ? pending.map((u) => u.name).join(', ')
      : `${pending.slice(0, 3).map((u) => u.name).join(', ')} e mais ${pending.length - 3}`;

  return (
    <div className="room-page">
      <header className="room-bar">
        <div className="room-title">
          <h1 title={room.name}>{room.name}</h1>
          <span className="pill">{room.isPublic ? 'Pública' : '🔒 Privada'}</span>
          <span className="pill" title="Pessoas na sala">👥 {users.length}</span>
        </div>
        <div className="room-actions">
          <button className="btn btn-ghost btn-sm" onClick={copyLink}>{copied ? 'link copiado!' : 'copiar link'}</button>
          <button className="btn btn-ghost btn-sm" onClick={leave}>sair da sala</button>
          <button className="btn btn-ghost btn-sm" onClick={logout}>logout</button>
        </div>
      </header>

      <main ref={gameAreaRef} className="game-area">
        <div className="seats seats-top">{seats(users.slice(0, half))}</div>

        <section className="mesa" aria-live="polite">
          {revealed ? (
            <>
              {results.length > 0 ? (
                <>
                  <div className="results">
                    {results.map(([card, count], i) => (
                      <span key={card} className={`result-chip ${i === 0 ? 'top' : ''}`}>
                        <strong>{card}</strong> × {count}
                      </span>
                    ))}
                  </div>
                  {unanimous && <p className="consensus">🎉 Consenso!</p>}
                </>
              ) : (
                <p className="mesa-status">Ninguém votou nesta rodada.</p>
              )}
              <button className="btn btn-primary" onClick={reset}>Zerar Votação</button>
            </>
          ) : (
            <>
              <p className="mesa-status">
                {voters.length === 0
                  ? 'Aguardando votantes…'
                  : `${voted.length} de ${voters.length} votaram`}
              </p>
              {voters.length > 0 && (
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={voters.length}
                  aria-valuenow={voted.length}
                  aria-label="Votos recebidos"
                >
                  <div className="progress-fill" style={{ width: `${(voted.length / voters.length) * 100}%` }} />
                </div>
              )}
              <button className="btn btn-primary" onClick={reveal} disabled={!allVoted}>Revelar Cartas</button>
              {pending.length > 0 && <p className="mesa-hint">Aguardando: {pendingNames}</p>}
            </>
          )}
        </section>

        <div className="seats seats-bottom">{seats(users.slice(half))}</div>

        {balls.map((ball) => (
          <div
            key={ball.id}
            className={`ball ${ball.impacting ? 'impact' : ''}`}
            style={{ left: ball.x, top: ball.y, display: ball.isVisible ? 'block' : 'none' }}
          />
        ))}
      </main>

      <footer className="vote-area">
        {role === 'observer' ? (
          <p className="observer-note">👁 Você está observando. Troque para votante na tela inicial para participar.</p>
        ) : (
          <>
            <span className="vote-label">Escolha o tamanho da sua estimativa</span>
            <div className="vote-cards">
              {CARDS.map(({ value, label }) => (
                <button
                  key={value}
                  title={label}
                  className={`vote-avatar ${selectedCard === value ? 'selected' : ''}`}
                  aria-pressed={selectedCard === value}
                  onClick={() => handleVote(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </>
        )}
      </footer>
    </div>
  );
}
