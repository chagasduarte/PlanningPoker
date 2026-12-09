import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Coord, RoomInfo, User } from '../types';
import { loadRole } from '../lib/storage';
import { useAuth } from '../auth';
import { trackEvent } from '../lib/analytics';
import { useRoom } from '../hooks/useRoom';
import { usePaperBalls } from '../hooks/usePaperBalls';
import { useCelebration } from '../hooks/useCelebration';
import UserCard from './UserCard';
import { useState } from 'react';

const CARDS = ['PP', 'P', 'M', 'G'];

interface Props {
  room: RoomInfo;
  password?: string;
  onJoinError: (error: string) => void;
}

export default function RoomView({ room, password, onJoinError }: Props) {
  const navigate = useNavigate();
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const { account, logout: signOut } = useAuth();
  const [role] = useState(loadRole);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);

  const celebration = useCelebration();
  const { balls, throwBall: spawnBall } = usePaperBalls(gameAreaRef);

  const onReset = useCallback(() => {
    setSelectedCard(null);
    celebration.stop();
  }, [celebration.stop]);

  const { users, revealed, vote, reveal, reset, throwBall } = useRoom(room.id, password, role, {
    onReveal: celebration.celebrateIfUnanimous,
    onReset,
    onThrowBall: spawnBall,
    onUnauthorized: () => void signOut(),
    onJoinError,
    onRoomClosed: () => {
      alert('A sala foi encerrada pelo dono.');
      navigate('/rooms', { replace: true });
    },
  });

  const voters = users.filter((u) => u.role === 'voter');
  const allVoted = voters.length > 0 && voters.every((u) => u.card !== undefined);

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

  const leave = () => navigate('/rooms'); // desmontar a sala desconecta o socket
  const logout = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const renderCards = (list: User[]) =>
    list.map((u) => (
      <UserCard
        key={u.id}
        user={u}
        revealed={revealed}
        shaking={celebration.isCelebrating}
        draggable={celebration.canDrag}
        offset={celebration.offsets[u.id]}
        onMouseDown={(e) => celebration.startDrag(e, u.id)}
        onThrow={handleThrow}
      />
    ));

  return (
    <>
      <div ref={gameAreaRef} className="poker-room game-area">
        <div className="user">
          <div className="user-info">
            <span>{room.name}</span>
            <small className="fw-normal">{account?.name}</small>
            <button
              className="btn-mute"
              onClick={celebration.toggleMute}
              title={celebration.isMuted ? 'Ativar som' : 'Desativar som'}
            >
              {celebration.isMuted ? '🔇' : '🔊'}
            </button>
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-outline-light btn-sm" onClick={copyLink}>{copied ? 'link copiado!' : 'copiar link'}</button>
            <button className="btn btn-outline-light btn-sm" onClick={leave}>sair da sala</button>
            <button className="btn btn-success btn-sm" onClick={logout}>logout</button>
          </div>
        </div>

        <div className="main-area">
          <div className="users-left">{renderCards(users.slice(8, 10))}</div>
          <div className="users-top">{renderCards(users.slice(0, 3))}</div>
          <div className="mesa">
            {!revealed ? (
              <button className="btn btn-primary" onClick={reveal} disabled={!allVoted}>Revelar Cartas</button>
            ) : (
              <button className="btn btn-zerar" onClick={reset}>Zerar Votação</button>
            )}
          </div>
          <div className="users-right">{renderCards(users.slice(5, 8))}</div>
          <div className="users-button">{renderCards(users.slice(3, 5))}</div>
        </div>

        {balls.map((ball) => (
          <div
            key={ball.id}
            className={`ball ${ball.impacting ? 'impact' : ''}`}
            style={{ left: ball.x, top: ball.y, display: ball.isVisible ? 'block' : 'none' }}
          />
        ))}
      </div>

      <div className="vote-area">
        {CARDS.map((card) => (
          <div className="vote-card" key={card}>
            <button
              className={`vote-avatar ${selectedCard === card ? 'selected' : ''}`}
              onClick={() => handleVote(card)}
            >
              {card}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
