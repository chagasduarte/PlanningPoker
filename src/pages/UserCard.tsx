import { useRef, type KeyboardEvent } from 'react';
import type { User } from '../types';

interface Props {
  user: User;
  revealed: boolean;
  isMe?: boolean;
  onThrow: (el: HTMLElement) => void;
}

export default function UserCard({ user, revealed, isMe = false, onThrow }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const avatarClass = [
    'user-avatar',
    user.card ? 'voted' : '',
    revealed ? 'revailed' : '',
    user.role === 'observer' ? 'observe' : '',
  ].join(' ');

  const throwBall = () => ref.current && onThrow(ref.current);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      throwBall();
    }
  };

  return (
    <div
      ref={ref}
      id={`user-${user.id}`}
      className={`user-card ${isMe ? 'me' : ''}`}
      role="button"
      tabIndex={0}
      title={`Jogar uma bolinha de papel em ${user.name}`}
      onClick={throwBall}
      onKeyDown={onKeyDown}
    >
      <div className={avatarClass}>
        <span>{user.card}</span>
      </div>
      <div className="user-name">
        {user.name}
        {isMe && <span className="visually-hidden"> (você)</span>}
      </div>
    </div>
  );
}
