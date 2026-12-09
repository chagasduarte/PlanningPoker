import { useRef } from 'react';
import type { User } from '../types';

interface Props {
  user: User;
  revealed: boolean;
  onThrow: (el: HTMLElement) => void;
}

export default function UserCard({ user, revealed, onThrow }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const avatarClass = [
    'user-avatar',
    user.card ? 'voted' : '',
    revealed ? 'revailed' : '',
    user.role === 'observer' ? 'observe' : '',
  ].join(' ');

  return (
    <div
      ref={ref}
      id={`user-${user.id}`}
      className="user-card"
      onClick={() => ref.current && onThrow(ref.current)}
    >
      <div className={avatarClass}>
        <span>{user.card}</span>
      </div>
      <div className="user-name">{user.name}</div>
    </div>
  );
}
