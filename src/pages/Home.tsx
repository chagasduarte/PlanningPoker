import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Role } from '../types';
import { loadRole, saveRole } from '../lib/storage';
import { SERVER_URL } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { useAuth } from '../auth';

function VoterIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="16" r="8" fill="#FFD700" />
      <rect x="22" y="28" width="20" height="28" rx="4" fill="#0077FF" />
      <g transform="translate(36, 20)">
        <rect x="0" y="0" width="12" height="18" rx="2" fill="white" stroke="black" strokeWidth="2">
          <animateTransform attributeName="transform" type="scale" values="1;1.2;1" dur="1.5s" repeatCount="indefinite" />
        </rect>
        <text x="3" y="12" fontSize="10" fontWeight="bold" fill="black">P</text>
      </g>
    </svg>
  );
}

function ObserverIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="16" r="8" fill="#FFD700" />
      <rect x="22" y="28" width="20" height="28" rx="4" fill="#2B5252" />
      <ellipse cx="32" cy="42" rx="10" ry="6" fill="white" stroke="black" strokeWidth="2">
        <animate attributeName="ry" values="6;1;6" dur="2s" begin="0s;3s;6.5s;10s" repeatCount="indefinite" />
      </ellipse>
      <circle cx="32" cy="42" r="3" fill="#0077FF">
        <animate attributeName="r" values="3;0.5;3" dur="2s" begin="0s;3s;6.5s;10s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

const PROVIDER_LABELS: Record<string, string> = { google: 'Entrar com Google', github: 'Entrar com GitHub' };
const ERROR_LABELS: Record<string, string> = {
  access_denied: 'Login cancelado.',
  invalid_state: 'Sessão de login inválida. Tente novamente.',
  oauth_failed: 'Não foi possível concluir o login. Tente novamente.',
  provider_disabled: 'Este provedor não está disponível.',
};

function GithubLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="#1f2328">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

const PROVIDER_ICONS: Record<string, () => ReactElement> = { github: GithubLogo, google: GoogleLogo };

export default function Home() {
  const navigate = useNavigate();
  const { account, loading, logout } = useAuth();
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(loadRole);
  const [providers, setProviders] = useState<string[] | null>(null);
  const authError = params.get('authError');

  useEffect(() => {
    fetch(`${SERVER_URL}/auth/providers`)
      .then((r) => r.json())
      .then(setProviders)
      .catch(() => setProviders([]));
  }, []);

  const enterRoom = (e: FormEvent) => {
    e.preventDefault();
    saveRole(role);
    trackEvent('Entrar', { type: role });
    navigate('/lobby');
  };

  return (
    <div className="home">
      <div id="title">
        <img
          id="title-icon"
          alt=""
          src="https://images.vexels.com/media/users/3/331657/isolated/preview/7c5aee42777eadcc524c1adfa3d811a2-pair-of-aces-and-poker-chips.png?width=1040"
        />
        <h1>Planning Poker</h1>
      </div>
      <p className="tagline">Estime tarefas com o seu time, em tempo real.</p>

      {loading ? (
        <div className="spinner" role="status" aria-label="Carregando" />
      ) : !account ? (
        <div id="forms" className="d-flex flex-column gap-2">
          {authError && <div className="alert alert-warning py-2 mb-1" role="alert">{ERROR_LABELS[authError] ?? 'Erro ao entrar.'}</div>}
          {providers === null ? null : providers.length === 0 ? (
            <div className="alert alert-secondary py-2">Nenhum provedor de login configurado no servidor.</div>
          ) : (
            providers.map((p) => {
              const Icon = PROVIDER_ICONS[p];
              return (
                <a key={p} className="btn-provider" href={`${SERVER_URL}/auth/${p}`}>
                  {Icon && <Icon />}
                  {PROVIDER_LABELS[p] ?? p}
                </a>
              );
            })
          )}
        </div>
      ) : (
        <form onSubmit={enterRoom} id="forms" className="panel">
          <div className="user-chip">
            {account.avatarUrl ? (
              <img src={account.avatarUrl} alt="" width="36" height="36" className="rounded-circle" />
            ) : (
              <span className="avatar-fallback" aria-hidden="true">{account.name.charAt(0).toUpperCase()}</span>
            )}
            <div className="who">
              <strong>{account.name}</strong>
            </div>
            <button type="button" className="link-btn" onClick={logout}>
              sair
            </button>
          </div>

          <p className="role-hint">Como você quer participar?</p>
          <div className="role-selector mb-4" role="radiogroup" aria-label="Como você quer participar?">
            <div
              role="radio"
              aria-checked={role === 'voter'}
              tabIndex={0}
              className={`role-card ${role === 'voter' ? 'selected' : ''}`}
              onClick={() => setRole('voter')}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setRole('voter')}
            >
              <VoterIcon />
              <strong>Votante</strong>
              <small>Participa da votação</small>
            </div>
            <div
              role="radio"
              aria-checked={role === 'observer'}
              tabIndex={0}
              className={`role-card ${role === 'observer' ? 'selected' : ''}`}
              onClick={() => setRole('observer')}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setRole('observer')}
            >
              <ObserverIcon />
              <strong>Observador</strong>
              <small>Só acompanha</small>
            </div>
          </div>
          <button className="btn btn-primary btn-lg-cta w-100">Continuar</button>
        </form>
      )}
    </div>
  );
}
