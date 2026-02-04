import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { User } from '../models/user.model';
import { PaperBall } from '../models/ball.model';
import { Coordenadas } from '../models/coord.model';

@Injectable({
  providedIn: 'root'
})
export class SocketService {

  private socket: Socket | null = null;
  private readonly SERVER_URL = 'https://planningpoker-api-pxer.onrender.com/';

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      this.socket = io(this.SERVER_URL);
    }
  }

  join(user: User) {
    this.socket?.emit('join', user);
  }

  vote(id: string, card: string) {
    this.socket?.emit('vote', { id, card });
  }

  reveal() {
    this.socket?.emit('reveal');
  }

  reset() {
    this.socket?.emit('reset');
  }

  init() {
    this.socket?.emit('init');
  }

  throwBall(ball: Coordenadas) {
    this.socket?.emit('throwBall', ball);
  }

  onUserLogged(): void {
    this.socket?.on('userInfo', (user: User) => {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('poker-user', JSON.stringify(user));
        console.log(user);
      }
    })
  }

  onUsersUpdate(): Observable<User[]> {
    return new Observable((observer) => {
      this.socket?.on('updateUsers', (users: User[]) => {
        observer.next(users);
      });
    });
  }

  onReveal(): Observable<void> {
    return new Observable<void>((observer) => {
      const handler = () => observer.next();

      this.socket?.on('revealCards', handler);

      return () => {
        this.socket?.off('revealCards', handler);
      };
    });
  }

  onReset(): Observable<void> {
    return new Observable<void>((observer) => {
      const handler = () => observer.next();

      this.socket?.on('resetCards', handler);

      return () => {
        this.socket?.off('resetCards', handler);
      };
    });
  }

  onInit(): Observable<boolean> {
    return new Observable<boolean>((observer) => {
      this.socket?.on('init', (isRevailed: boolean) => {
        observer.next(isRevailed);
      })
    });
  }

  onThrowBall(): Observable<Coordenadas> {
    return new Observable<Coordenadas>((observe) => {
      this.socket?.on('throwBalls', (ball: Coordenadas) => {
        observe.next(ball);
      })
    });
  }
}
