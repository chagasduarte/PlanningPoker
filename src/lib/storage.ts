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
