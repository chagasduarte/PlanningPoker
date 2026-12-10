import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Lobby from './Lobby';
import { ApiError } from '../lib/api';
import { getRoomPassword } from '../lib/storage';
import { renderAt } from '../test/utils';

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('../lib/api', async (orig) => ({ ...(await orig<typeof import('../lib/api')>()), apiFetch: api.apiFetch }));
const logout = vi.fn();
vi.mock('../auth', () => ({ useAuth: () => ({ account: { name: 'Ana' }, logout }) }));

const R = (o = {}) => ({ id: 'r1', name: 'Sala', isPublic: true, ownerName: 'Bia', online: 2, ...o });
const LIST = { public: [R({ id: 'p1', name: 'Pública', online: 3 })], mine: [R({ id: 'm1', name: 'Minha', isPublic: false })] };
const show = () => renderAt(<Lobby />, { path: '/lobby' });
// Retorna void: devolver o mock de um beforeEach o faria ser chamado como função de limpeza.
const route = (map: Record<string, unknown>): void => {
  api.apiFetch.mockImplementation(async (path: string, init?: { method?: string }) => {
    const v = map[`${init?.method ?? 'GET'} ${path}`];
    if (v instanceof Error) throw v;
    return v;
  });
};

beforeEach(() => { api.apiFetch.mockReset(); logout.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe('Lobby listagem', () => {
  it('mostra salas públicas e minhas, com dono, online e cadeado', async () => {
    route({ 'GET /rooms': LIST });
    show();
    expect(await screen.findByText('Pública')).toBeInTheDocument();
    expect(screen.getByText('por Bia · 3 online')).toBeInTheDocument();
    expect(screen.getByText(/🔒/)).toHaveTextContent('Minha');
    expect(screen.getByText('Ana')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'entrar' });
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/room/m1', '/room/p1']);
  });

  it('listas vazias mostram mensagens', async () => {
    route({ 'GET /rooms': { public: [], mine: [] } });
    show();
    expect(await screen.findByText('Você ainda não criou salas.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma sala pública no momento.')).toBeInTheDocument();
  });

  it('erro ao carregar mostra alerta', async () => {
    route({ 'GET /rooms': new ApiError(500, 'x') });
    show();
    expect(await screen.findByText('Não foi possível carregar as salas.')).toBeInTheDocument();
  });

  it('atualiza a cada 10s e para ao desmontar', async () => {
    vi.useFakeTimers();
    route({ 'GET /rooms': LIST });
    const { unmount } = show();
    await act(async () => {});
    expect(api.apiFetch).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(api.apiFetch).toHaveBeenCalledTimes(2);
    unmount();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(api.apiFetch).toHaveBeenCalledTimes(2);
  });

  it('perfil leva a / e logout chama logout', async () => {
    route({ 'GET /rooms': LIST });
    show();
    expect(screen.getByRole('link', { name: 'perfil' })).toHaveAttribute('href', '/');
    await userEvent.click(screen.getByRole('button', { name: 'logout' }));
    expect(logout).toHaveBeenCalled();
  });
});

describe('Lobby criar sala', () => {
  beforeEach(() => route({ 'GET /rooms': LIST }));
  const nameInput = () => screen.getByPlaceholderText('Nome da sala');
  const submit = () => userEvent.click(screen.getByRole('button', { name: 'Criar e entrar' }));
  const posts = () => api.apiFetch.mock.calls.filter(([, i]) => i?.method === 'POST');

  it('exige nome', async () => {
    show();
    await userEvent.type(nameInput(), '   ');
    await submit();
    expect(screen.getByText('Informe um nome para a sala.')).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it('sala privada exige senha de 4+ caracteres e mostra quantos digitou', async () => {
    show();
    await userEvent.type(nameInput(), 'Sala');
    await userEvent.click(screen.getByLabelText(/Privada/));
    await userEvent.type(screen.getByPlaceholderText(/Senha/), 'abc');
    await submit();
    expect(screen.getByText('A senha deve ter pelo menos 4 caracteres (você digitou 3).')).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it('cria sala pública sem senha e navega para ela', async () => {
    route({ 'GET /rooms': LIST, 'POST /rooms': { id: 'novo' } });
    show();
    await userEvent.type(nameInput(), 'Nova');
    await submit();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/room/novo'));
    expect(posts()[0]).toEqual(['/rooms', { method: 'POST', body: { name: 'Nova', isPublic: true, password: undefined } }]);
  });

  it('cria sala privada, guarda a senha na sessão e navega', async () => {
    route({ 'GET /rooms': LIST, 'POST /rooms': { id: 'priv' } });
    show();
    await userEvent.type(nameInput(), 'Secreta');
    await userEvent.click(screen.getByLabelText(/Privada/));
    await userEvent.type(screen.getByPlaceholderText(/Senha/), 'segredo');
    await submit();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/room/priv'));
    expect(posts()[0][1].body).toEqual({ name: 'Secreta', isPublic: false, password: 'segredo' });
    expect(getRoomPassword('priv')).toBe('segredo');
  });

  it('campo de senha só aparece em sala privada', async () => {
    show();
    expect(screen.queryByPlaceholderText(/Senha/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Privada/));
    expect(screen.getByPlaceholderText(/Senha/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Pública/));
    expect(screen.queryByPlaceholderText(/Senha/)).not.toBeInTheDocument();
  });

  it.each([
    [new ApiError(400, 'invalid_name'), 'Informe um nome de até 60 caracteres.'],
    [new ApiError(400, 'invalid_password'), 'A senha deve ter de 4 a 100 caracteres.'],
    [new ApiError(401, 'unauthorized'), 'Sua sessão expirou. Faça login novamente.'],
    [new ApiError(500, 'boom'), 'O servidor recusou a criação (500).'],
    [new TypeError('offline'), /Não foi possível conectar ao servidor/],
  ])('erro do servidor %#: mensagem amigável e não navega', async (err, text) => {
    route({ 'GET /rooms': LIST, 'POST /rooms': err });
    show();
    await userEvent.type(nameInput(), 'X');
    await submit();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar e entrar' })).toBeEnabled();
  });

  it('desabilita o botão e mostra "Criando…" durante a requisição', async () => {
    let done!: (v: unknown) => void;
    api.apiFetch.mockImplementation((path: string, init?: { method?: string }) =>
      init?.method === 'POST' ? new Promise((r) => { done = r; }) : Promise.resolve(LIST));
    show();
    await userEvent.type(nameInput(), 'X');
    await submit();
    expect(screen.getByRole('button', { name: 'Criando…' })).toBeDisabled();
    await act(async () => done({ id: 'r' }));
  });
});

describe('Lobby apagar e entrar por código', () => {
  beforeEach(() => route({ 'GET /rooms': LIST, 'DELETE /rooms/m1': undefined }));

  it('apagar pede confirmação, chama DELETE e recarrega', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    show();
    const row = (await screen.findByText(/🔒 Minha/)).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'apagar' }));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('"Minha"'));
    await waitFor(() => expect(api.apiFetch).toHaveBeenCalledWith('/rooms/m1', { method: 'DELETE' }));
    await waitFor(() => expect(api.apiFetch.mock.calls.filter(([p]) => p === '/rooms').length).toBe(2));
  });

  it('cancelar a confirmação não apaga', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    show();
    const row = (await screen.findByText(/🔒 Minha/)).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'apagar' }));
    expect(api.apiFetch).not.toHaveBeenCalledWith('/rooms/m1', expect.anything());
  });

  it('falha ao apagar é ignorada e a lista recarrega', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    route({ 'GET /rooms': LIST, 'DELETE /rooms/m1': new ApiError(403, 'forbidden') });
    show();
    const row = (await screen.findByText(/🔒 Minha/)).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'apagar' }));
    await waitFor(() => expect(api.apiFetch.mock.calls.filter(([p]) => p === '/rooms').length).toBe(2));
  });

  it('só salas próprias têm o botão apagar', async () => {
    show();
    await screen.findByText('Pública');
    expect(screen.getAllByRole('button', { name: 'apagar' })).toHaveLength(1);
  });

  it('entrar por código: botão desabilitado se vazio; aceita código puro', async () => {
    show();
    const btn = screen.getByRole('button', { name: 'Entrar' });
    expect(btn).toBeDisabled();
    await userEvent.type(screen.getByPlaceholderText(/Código ou link/), '  abc123 ');
    await userEvent.click(btn);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/room/abc123'));
  });

  it('entrar por link completo extrai o último segmento (mesmo com barra final)', async () => {
    show();
    await userEvent.type(screen.getByPlaceholderText(/Código ou link/), 'https://site.com/room/xyz/');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/room/xyz'));
  });
});
