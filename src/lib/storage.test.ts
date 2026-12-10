import { describe, expect, it } from 'vitest';
import * as s from './storage';

describe('token', () => {
  it('salva, lê e limpa', () => {
    expect(s.getToken()).toBeNull();
    s.saveToken('abc');
    expect(s.getToken()).toBe('abc');
    s.clearToken();
    expect(s.getToken()).toBeNull();
  });
});

describe('role', () => {
  it('padrão é voter e só observer é persistido como tal', () => {
    expect(s.loadRole()).toBe('voter');
    s.saveRole('observer');
    expect(s.loadRole()).toBe('observer');
    localStorage.setItem('poker-role', 'qualquer');
    expect(s.loadRole()).toBe('voter');
    s.saveRole('voter');
    expect(s.loadRole()).toBe('voter');
  });
});

describe('senha da sala', () => {
  it('é guardada por sala na sessionStorage', () => {
    expect(s.getRoomPassword('a')).toBeUndefined();
    s.saveRoomPassword('a', 'pw');
    s.saveRoomPassword('b', 'outra');
    expect(s.getRoomPassword('a')).toBe('pw');
    expect(s.getRoomPassword('b')).toBe('outra');
    expect(localStorage.length).toBe(0);
    s.clearRoomPassword('a');
    expect(s.getRoomPassword('a')).toBeUndefined();
    expect(s.getRoomPassword('b')).toBe('outra');
  });
});

describe('returnTo', () => {
  it('devolve o caminho uma única vez', () => {
    s.saveReturnTo('/room/x');
    expect(s.takeReturnTo()).toBe('/room/x');
    expect(s.takeReturnTo()).toBeNull();
  });

  it('rejeita valores que não começam com "/" (open redirect)', () => {
    s.saveReturnTo('https://evil.com');
    expect(s.takeReturnTo()).toBeNull();
    expect(sessionStorage.getItem('poker-return-to')).toBeNull();
  });
});
