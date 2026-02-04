import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

export const hasUserGuard: CanActivateFn = (route, state) => {
  const platformId = inject(PLATFORM_ID);
  const router = inject(Router);

  if (isPlatformBrowser(platformId)) {
    const jsonuser = localStorage.getItem("poker-user");
    if (jsonuser) {
      return true;
    }
    alert("usuário não logado");
    router.navigate(['/']);
    return false;
  }

  return true; // Allow on server, let browser handle redirect
};
