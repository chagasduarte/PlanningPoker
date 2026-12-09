import { useRef } from 'react';
import type { User } from '../types';

interface Props {
  user: User;
  revealed: boolean;
  shaking: boolean;
  draggable: boolean;
  offset?: { x: number; y: number };
  onMouseDown: (e: React.MouseEvent) => void;
  onThrow: (el: HTMLElement) => void;
}

export default function UserCard({ user, revealed, shaking, draggable, offset, onMouseDown, onThrow }: Props) {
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
      className={`user-card ${shaking ? 'shaking' : ''} ${draggable ? 'draggable' : ''}`}
      style={offset ? { top: offset.y, left: offset.x } : undefined}
      onMouseDown={onMouseDown}
      onClick={() => !draggable && ref.current && onThrow(ref.current)}
    >
      <div className={avatarClass}>
        <span>{user.card}</span>
      </div>
      <div className="user-name">{user.name}</div>
    </div>
  );
}
