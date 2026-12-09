import type { Role } from '../types';

const TOKEN_KEY = 'poker-token';
const ROLE_KEY = 'poker-role';
const MUTE_KEY = 'poker-muted';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const loadRole = (): Role => (localStorage.getItem(ROLE_KEY) === 'observer' ? 'observer' : 'voter');
export const saveRole = (role: Role) => localStorage.setItem(ROLE_KEY, role);

export const loadMuted = () => localStorage.getItem(MUTE_KEY) === 'true';
export const saveMuted = (muted: boolean) => localStorage.setItem(MUTE_KEY, String(muted));

// Senha de sala privada: só na sessão da aba, para sobreviver a um F5.
export const getRoomPassword = (roomId: string) => sessionStorage.getItem(`poker-room-pw:${roomId}`) ?? undefined;
export const saveRoomPassword = (roomId: string, pw: string) => sessionStorage.setItem(`poker-room-pw:${roomId}`, pw);
export const clearRoomPassword = (roomId: string) => sessionStorage.removeItem(`poker-room-pw:${roomId}`);

export const saveReturnTo = (path: string) => sessionStorage.setItem('poker-return-to', path);
export function takeReturnTo(): string | null {
  const path = sessionStorage.getItem('poker-return-to');
  sessionStorage.removeItem('poker-return-to');
  return path?.startsWith('/') ? path : null;
}
