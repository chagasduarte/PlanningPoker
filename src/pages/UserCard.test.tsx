import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UserCard from './UserCard';
import type { User } from '../types';

const user = (o: Partial<User> = {}): User => ({ id: 's1', name: 'Ana', role: 'voter', ...o });
const avatar = (c: HTMLElement) => c.querySelector('.user-avatar')!;

describe('UserCard', () => {
  it('mostra nome, id e a carta', () => {
    const { container } = render(<UserCard user={user({ card: 'P' })} revealed={false} onThrow={vi.fn()} />);
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(container.querySelector('#user-s1')).toBeInTheDocument();
    expect(avatar(container)).toHaveTextContent('P');
  });

  it('classes: voted quando há carta, revailed quando revelado, observe para observador', () => {
    const { container, rerender } = render(<UserCard user={user()} revealed={false} onThrow={vi.fn()} />);
    expect(avatar(container)).not.toHaveClass('voted', 'revailed', 'observe');
    rerender(<UserCard user={user({ card: 'M' })} revealed onThrow={vi.fn()} />);
    expect(avatar(container)).toHaveClass('voted', 'revailed');
    rerender(<UserCard user={user({ role: 'observer' })} revealed={false} onThrow={vi.fn()} />);
    expect(avatar(container)).toHaveClass('observe');
  });

  it('isMe adiciona a classe "me"; sem isMe não tem', () => {
    const { container, rerender } = render(<UserCard user={user()} revealed={false} onThrow={vi.fn()} />);
    expect(container.querySelector('.user-card')).not.toHaveClass('me');
    rerender(<UserCard user={user()} revealed={false} isMe onThrow={vi.fn()} />);
    expect(container.querySelector('.user-card')).toHaveClass('me');
    expect(screen.getByText('(você)')).toBeInTheDocument();
  });

  it('funciona pelo teclado (Enter e espaço) e é focável', async () => {
    const onThrow = vi.fn();
    const { container } = render(<UserCard user={user()} revealed={false} onThrow={onThrow} />);
    const card = container.querySelector('.user-card') as HTMLElement;
    expect(card).toHaveAttribute('role', 'button');
    card.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await userEvent.keyboard('a');
    expect(onThrow).toHaveBeenCalledTimes(2);
  });

  it('clicar chama onThrow com o elemento do cartão', async () => {
    const onThrow = vi.fn();
    const { container } = render(<UserCard user={user()} revealed={false} onThrow={onThrow} />);
    await userEvent.click(screen.getByText('Ana'));
    expect(onThrow).toHaveBeenCalledWith(container.querySelector('.user-card'));
  });
});
