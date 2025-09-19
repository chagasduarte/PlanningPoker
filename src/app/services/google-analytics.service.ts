import { Injectable } from '@angular/core';

declare let gtag: Function;

@Injectable({
  providedIn: 'root'
})
export class GoogleAnalyticsService {
  
  event(action: string, params: any) {
    gtag('event', action, params);
  }
}
