import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RoomView from './RoomView';
import { saveRole } from '../lib/storage';
import { renderAt } from '../test/utils';
import type { User } from '../types';

const m = vi.hoisted(() => ({
  room: { vote: vi.fn(), reveal: vi.fn(), reset: vi.fn(), throwBall: vi.fn(), users: [] as any[], me: undefined as any, revealed: false, handlers: null as any, args: [] as any[] },
  balls: { throwBall: vi.fn(), balls: [] as any[] },
  confetti: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('../hooks/useRoom', () => ({
  useRoom: (...args: any[]) => { m.room.args = args; m.room.handlers = args[3]; return m.room; },
}));
vi.mock('../hooks/usePaperBalls', () => ({ usePaperBalls: () => m.balls }));
vi.mock('../hooks/useConfetti', () => ({ useConfetti: () => m.confetti }));
vi.mock('../auth', () => ({ useAuth: () => ({ account: { name: 'Ana' }, logout: m.signOut }) }));

const ROOM = { id: 'r1', name: 'Minha Sala', isPublic: true } as any;
const u = (id: string, o: Partial<User> = {}): User => ({ id, name: `U${id}`, role: 'voter', ...o });
const show = (props: Partial<React.ComponentProps<typeof RoomView>> = {}) =>
  renderAt(<RoomView room={ROOM} onJoinError={vi.fn()} {...props} />, { path: '/room/:roomId', entry: '/room/r1' });

beforeEach(() => {
  Object.assign(m.room, { users: [], me: undefined, revealed: false });
  Object.values(m.room).forEach((v) => (typeof v === 'function' && 'mockClear' in v ? (v as any).mockClear() : null));
  m.balls.balls = [];
  m.balls.throwBall.mockClear(); m.confetti.mockClear(); m.signOut.mockReset();
});

describe('RoomView', () => {
  it('mostra nome e visibilidade da sala e conecta com id, senha e papel', () => {
    show({ password: 'pw' });
    expect(screen.getByRole('heading', { name: 'Minha Sala' })).toBeInTheDocument();
    expect(screen.getByText('Pública')).toBeInTheDocument();
    expect(m.room.args.slice(0, 3)).toEqual(['r1', 'pw', 'voter']);
  });

  it('sala privada mostra o selo de privada; contador mostra quantas pessoas há na sala', () => {
    m.room.users = [u('1'), u('2')];
    show({ room: { ...ROOM, isPublic: false } });
    expect(screen.getByText('🔒 Privada')).toBeInTheDocument();
    expect(screen.getByTitle('Pessoas na sala')).toHaveTextContent('2');
  });

  it('destaca o próprio assento (com base no id do socket)', () => {
    m.room.users = [u('1'), u('2')];
    m.room.me = u('2');
    const { container } = show();
    expect(container.querySelector('#user-1')).not.toHaveClass('me');
    expect(container.querySelector('#user-2')).toHaveClass('me');
  });

  it('usa o papel salvo (observador)', () => {
    saveRole('observer');
    show();
    expect(m.room.args[2]).toBe('observer');
  });

  it('mostra as 4 cartas de voto', () => {
    show();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(expect.arrayContaining(['PP', 'P', 'M', 'G']));
  });

  it('votar marca a carta, envia o voto e registra o evento', async () => {
    window.gtag = vi.fn();
    show();
    const btn = screen.getByRole('button', { name: 'M' });
    await userEvent.click(btn);
    expect(m.room.vote).toHaveBeenCalledWith('M');
    expect(btn).toHaveClass('selected');
    expect(window.gtag).toHaveBeenCalledWith('event', 'vote', { card: 'M' });
    delete window.gtag;
  });

  it('observador não vê as cartas de voto, só um aviso', () => {
    saveRole('observer');
    show();
    expect(screen.queryByRole('button', { name: 'G' })).not.toBeInTheDocument();
    expect(screen.getByText(/Você está observando/)).toBeInTheDocument();
    expect(m.room.vote).not.toHaveBeenCalled();
  });

  it('a carta escolhida fica marcada como pressionada (aria-pressed)', async () => {
    show();
    const btn = screen.getByRole('button', { name: 'P' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });

  it('onReset (do hook) limpa a carta selecionada', async () => {
    show();
    const btn = screen.getByRole('button', { name: 'P' });
    await userEvent.click(btn);
    expect(btn).toHaveClass('selected');
    act(() => m.room.handlers.onReset());
    expect(btn).not.toHaveClass('selected');
  });

  it('"Revelar Cartas" fica desabilitado até todos os votantes votarem', () => {
    m.room.users = [u('1', { card: 'P' }), u('2')];
    const { unmount } = show();
    expect(screen.getByRole('button', { name: 'Revelar Cartas' })).toBeDisabled();
    unmount();
    m.room.users = [u('1', { card: 'P' }), u('2', { card: 'G' }), u('o', { role: 'observer' })];
    show();
    expect(screen.getByRole('button', { name: 'Revelar Cartas' })).toBeEnabled();
  });

  it('sem votantes não dá para revelar', () => {
    m.room.users = [u('o', { role: 'observer' })];
    show();
    expect(screen.getByRole('button', { name: 'Revelar Cartas' })).toBeDisabled();
  });

  it('revelar e zerar chamam o hook', async () => {
    m.room.users = [u('1', { card: 'P' })];
    const { unmount } = show();
    await userEvent.click(screen.getByRole('button', { name: 'Revelar Cartas' }));
    expect(m.room.reveal).toHaveBeenCalled();
    unmount();
    m.room.revealed = true;
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Zerar Votação' }));
    expect(m.room.reset).toHaveBeenCalled();
  });

  it('distribui os jogadores metade em cima e metade embaixo, sem limite', () => {
    const count = (c: HTMLElement, cls: string) => c.querySelectorAll(`.${cls} .user-card`).length;
    m.room.users = Array.from({ length: 11 }, (_, i) => u(String(i)));
    const { container, unmount } = show();
    expect([count(container, 'seats-top'), count(container, 'seats-bottom')]).toEqual([6, 5]);
    unmount();
    m.room.users = Array.from({ length: 2 }, (_, i) => u(String(i)));
    const second = show();
    expect([count(second.container, 'seats-top'), count(second.container, 'seats-bottom')]).toEqual([1, 1]);
  });

  it('mostra o progresso da votação e quem falta votar', () => {
    m.room.users = [u('1', { card: 'P' }), u('2', { name: 'Bia' }), u('3', { name: 'Caio' }), u('o', { role: 'observer' })];
    show();
    expect(screen.getByText('1 de 3 votaram')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Votos recebidos' })).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText('Aguardando: Bia, Caio')).toBeInTheDocument();
  });

  it('com muitos pendentes resume a lista de quem falta', () => {
    m.room.users = ['a', 'b', 'c', 'd', 'e'].map((n) => u(n, { name: n.toUpperCase() }));
    show();
    expect(screen.getByText('Aguardando: A, B, C e mais 2')).toBeInTheDocument();
  });

  it('sem votantes mostra "Aguardando votantes…"', () => {
    show();
    expect(screen.getByText('Aguardando votantes…')).toBeInTheDocument();
  });

  it('revelado: mostra a distribuição dos votos, destacando o mais votado', () => {
    m.room.revealed = true;
    m.room.users = [u('1', { card: 'M' }), u('2', { card: 'M' }), u('3', { card: 'G' })];
    const { container } = show();
    const chips = [...container.querySelectorAll('.result-chip')];
    expect(chips.map((c) => c.textContent)).toEqual(['M × 2', 'G × 1']);
    expect(chips[0]).toHaveClass('top');
    expect(chips[1]).not.toHaveClass('top');
    expect(screen.queryByText(/Consenso/)).not.toBeInTheDocument();
  });

  it('revelado com todos iguais: mostra "Consenso!"', () => {
    m.room.revealed = true;
    m.room.users = [u('1', { card: 'P' }), u('2', { card: 'P' })];
    show();
    expect(screen.getByText(/Consenso!/)).toBeInTheDocument();
  });

  it('um único votante não é consenso', () => {
    m.room.revealed = true;
    m.room.users = [u('1', { card: 'P' })];
    show();
    expect(screen.queryByText(/Consenso/)).not.toBeInTheDocument();
  });

  it('revelado sem nenhum voto avisa que ninguém votou', () => {
    m.room.revealed = true;
    m.room.users = [u('o', { role: 'observer' })];
    show();
    expect(screen.getByText('Ninguém votou nesta rodada.')).toBeInTheDocument();
  });

  it('conecta os handlers do hook: reveal→confete, throwBall→bolinha', () => {
    show();
    const users = [u('1', { card: 'P' })];
    m.room.handlers.onReveal(users);
    expect(m.confetti).toHaveBeenCalledWith(users);
    m.room.handlers.onThrowBall({ x: 1, y: 2 });
    expect(m.balls.throwBall).toHaveBeenCalledWith({ x: 1, y: 2 });
  });

  it('onJoinError é repassado ao pai', () => {
    const onJoinError = vi.fn();
    show({ onJoinError });
    m.room.handlers.onJoinError('wrong_password');
    expect(onJoinError).toHaveBeenCalledWith('wrong_password');
  });

  it('onUnauthorized faz logout', () => {
    show();
    m.room.handlers.onUnauthorized();
    expect(m.signOut).toHaveBeenCalled();
  });

  it('sala encerrada avisa e volta ao lobby', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    show();
    act(() => m.room.handlers.onRoomClosed());
    expect(alertSpy).toHaveBeenCalledWith('A sala foi encerrada pelo dono.');
    expect(screen.getByTestId('location')).toHaveTextContent('/lobby');
  });

  it('"sair da sala" vai ao lobby', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'sair da sala' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/lobby');
  });

  it('logout encerra a sessão e vai para /', async () => {
    m.signOut.mockResolvedValue(undefined);
    show();
    await userEvent.click(screen.getByRole('button', { name: 'logout' }));
    expect(m.signOut).toHaveBeenCalled();
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });

  it('copiar link usa o clipboard e mostra confirmação por 2s', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    show();
    vi.useFakeTimers();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'copiar link' })); });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/room/r1`);
    expect(screen.getByRole('button', { name: 'link copiado!' })).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.getByRole('button', { name: 'copiar link' })).toBeInTheDocument();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('clicar em um jogador arremessa bolinha com coordenadas em % da área', async () => {
    m.room.users = [u('1')];
    const { container } = show();
    const area = container.querySelector('.game-area')!;
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 400, height: 200 } as DOMRect);
    const card = container.querySelector('.user-card')!;
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({ left: 200, top: 100, width: 100, height: 50 } as DOMRect);
    await userEvent.click(card);
    // centro (250,125) → x = (250-100)/400 = 37.5%, y = (125-50)/200 = 37.5%
    expect(m.room.throwBall).toHaveBeenCalledWith({ x: 37.5, y: 37.5 });
  });

  it('renderiza as bolinhas em voo, ocultando as invisíveis', () => {
    m.balls.balls = [
      { id: 'a', x: 10, y: 20, isVisible: true, impacting: true },
      { id: 'b', x: 1, y: 2, isVisible: false },
    ];
    const { container } = show();
    const balls = container.querySelectorAll('.ball');
    expect(balls).toHaveLength(2);
    expect(balls[0]).toHaveClass('impact');
    expect(balls[0]).toHaveStyle({ left: '10px', top: '20px', display: 'block' });
    expect(balls[1]).not.toHaveClass('impact');
    expect(balls[1]).toHaveStyle({ display: 'none' });
  });
});
