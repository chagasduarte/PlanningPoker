import { AfterViewInit, Component, ElementRef, HostListener, Inject, OnDestroy, OnInit, PLATFORM_ID, ViewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { User } from '../../models/user.model';
import { ActivatedRoute, Router } from '@angular/router';
import { v4 as uuidv4 } from 'uuid';
import { CommonModule } from '@angular/common';
import { SocketService } from '../../services/socket.service';
import { PaperBall } from '../../models/ball.model';
import { Coordenadas } from '../../models/coord.model';
import { GoogleAnalyticsService } from '../../services/google-analytics.service';
import confetti from 'canvas-confetti';
import { Howl } from 'howler';

@Component({
  selector: 'app-room',
  standalone: true,
  imports: [
    CommonModule
  ],
  templateUrl: './room.component.html',
  styleUrl: './room.component.scss'
})
export class RoomComponent implements OnInit, OnDestroy, AfterViewInit {

  user!: User;
  users: User[] = [];
  topUsers: User[] = [];
  bottomUsers: User[] = [];
  leftUsers: User[] = [];
  rightUsers: User[] = [];
  cards: string[] = ["PP", "P", "M", "G"];
  selectedCard: string | null = null;
  allVoted = false;
  revealed = false;
  @ViewChild('gameArea') gameAreaRef!: ElementRef;
  gameSize = { width: 0, height: 0 };
  intervalId: any;
  celebrationSound: Howl | null = null;
  harlemShakeSound: Howl | null = null;
  isCelebrating = false;
  canDrag = false;
  isMuted = false;
  userOffsets: { [userId: string]: { x: number, y: number } | undefined } = {};
  draggingUserId: string | null = null;
  dragStartMouse: { x: number, y: number } = { x: 0, y: 0 };
  dragStartOffset: { x: number, y: number } = { x: 0, y: 0 };

  paperBalls: PaperBall[] = [];
  constructor(
    private socketService: SocketService,
    private readonly router: Router,
    private readonly googleAnalyticsService: GoogleAnalyticsService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }


  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.socketService.onUserLogged();
      this.socketService.onInit().subscribe(x => {
        this.revealed = x;
      });
      this.intervalId = setInterval(() => this.animateBalls2(), 16);

      this.askUserInfo();
      this.listenToUsers();
      this.listenToReveal();
      this.listenToReset();
      this.listenToThrowBall();
      if (this.user) {
        this.googleAnalyticsService.event("view_page", this.user);
      }
      this.initSounds();
      this.loadMutePreference();
    }
  }

  ngOnDestroy() {
    clearInterval(this.intervalId);
  }

  ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.updateSize();
      window.addEventListener('resize', () => this.updateSize());
    }
  }

  askUserInfo() {
    this.updateUserFromStorage();
    this.socketService.join(this.user);
    this.socketService.init();
  }

  listenToUsers() {
    this.socketService.onUsersUpdate().subscribe((users) => {
      this.users = users;
      this.distribuiUsers();
      this.updateAllVotedStatus();
    });
  }

  listenToReveal() {
    this.socketService.onReveal().subscribe(() => {
      this.revealed = true;
      var primeira = "";
      this.users.forEach(x => {
        if (x.role == "voter") {
          primeira = x.card || "";
        }
      })
      const todosIguais = this.users.every(user => (user.card == primeira && user.role == 'voter') || (user.role == 'observer'));
      if (todosIguais) {
        this.soltarConfetes()
      }
    });
  }
  listenToReset() {
    this.socketService.onReset().subscribe(() => {
      this.selectedCard = null;
      this.revealed = false;
      this.isCelebrating = false;
      this.canDrag = false;
      this.userOffsets = {};
      this.harlemShakeSound?.stop();
    })
  }

  listenToThrowBall() {
    this.socketService.onThrowBall().subscribe(x => {
      this.throwPaperBall(x);
    })
  }

  vote(card: string) {
    this.updateUserFromStorage();
    this.selectedCard = card;
    if (this.user.role === 'observer') return;
    this.socketService.vote(this.user.id, card);
    this.googleAnalyticsService.event("view_promotion", {
      items: [{
        promotion_id: 'popup_desconto_10',
        promotion_name: 'Popup Desconto Newsletter',
        creative_name: 'popup_banner_cadastro',
        creative_slot: 'home_page_top',
        location_id: 'home'
      }]
    });
  }

  revealCards() {
    this.socketService.reveal();
  }

  resetVotes() {
    this.socketService.reset();
  }

  updateAllVotedStatus() {
    const voters = this.users.filter(u => u.role === 'voter');
    const voted = voters.filter(u => u.card !== undefined);
    this.allVoted = voters.length > 0 && voters.length === voted.length;
  }

  isCurrentUser(user: User): boolean {
    return user.id === this.user.id;
  }

  maskCard(card?: string): string {
    return this.revealed ? (card || '') : '🂠'; // 🂠 = carta virada
  }

  distribuiUsers() {
    this.topUsers = this.users.slice(0, 3);
    this.rightUsers = this.users.slice(3, 5);
    this.bottomUsers = this.users.slice(5, 8);
    this.leftUsers = this.users.slice(8, 10);
  }

  updateUserFromStorage() {
    if (typeof localStorage != 'undefined') {
      const jsonuser = localStorage.getItem("poker-user");
      if (jsonuser)
        this.user = JSON.parse(jsonuser);
    }
  }
  logout() {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem("poker-user");
      this.socketService.reset(); // Disconnect from socket
      window.location.href = '/'; // Force full page reload to clear state
    }
  }



  updateSize() {
    const rect = this.gameAreaRef.nativeElement.getBoundingClientRect();
    this.gameSize = { width: rect.width, height: rect.height };
  }

  animateBalls() {
    this.paperBalls = this.paperBalls.map(ball => {
      if (ball.progress >= 1) {
        return { ...ball, isVisible: false };
      }

      const newProgress = ball.progress + 0.03;
      const t = newProgress;
      const curve = 4 * t * (1 - t); // curva parabólica

      const startX = this.gameSize.width;
      const startY = this.gameSize.height;

      const newX = startX + (ball.targetX - startX) * t;
      const newY = startY + (ball.targetY - startY) * t - curve * 100;

      return { ...ball, x: newX, y: newY, progress: newProgress };
    }).filter(ball => ball.isVisible || ball.progress < 1.2);
  }

  callThrowPaperBall(button: HTMLElement) {
    const rect = button.getBoundingClientRect();
    const gameRect = this.gameAreaRef.nativeElement.getBoundingClientRect();

    const relativeX = (rect.left + rect.width / 2) - gameRect.left;
    const relativeY = (rect.top + rect.height / 2) - gameRect.top;

    const coord: Coordenadas = {
      x: (relativeX / gameRect.width) * 100,
      y: (relativeY / gameRect.height) * 100
    };

    this.socketService.throwBall(coord);
  }

  throwPaperBall(button: Coordenadas) {

    const x = button.x;
    const y = button.y;

    const targetX = this.gameSize.width * (x / 100);
    const targetY = this.gameSize.height * (y / 100);

    const newBall = {
      x: this.gameSize.width * 0.95,
      y: this.gameSize.height * y / 100,
      targetX,
      targetY,
      fromPlayer: 0,
      progress: 0,
      id: uuidv4(),
      isVisible: true,
    };

    this.paperBalls.push(newBall);
  }

  animateBalls2() {
    this.paperBalls = this.paperBalls.map(ball => {
      if (ball.progress >= 1 && !ball.impacting) {
        // Impact starts: calculate initial bounce/physics values
        const reboundX = (Math.random() - 0.5) * 4; // Random side bounce
        const reboundY = -2 - Math.random() * 3;     // Bounce up
        const rotationVr = (Math.random() - 0.5) * 20;

        return {
          ...ball,
          impacting: true,
          vx: reboundX,
          vy: reboundY,
          rotation: 0,
          vr: rotationVr
        };
      }

      if (ball.progress >= 2.5) {
        return { ...ball, isVisible: false };
      }

      if (ball.impacting) {
        // Physics pass
        const gravity = 0.2;
        const nextVy = (ball.vy || 0) + gravity;
        const nextVx = (ball.vx || 0) * 0.98; // Air friction

        return {
          ...ball,
          x: ball.x + (ball.vx || 0),
          y: ball.y + (ball.vy || 0),
          vy: nextVy,
          vx: nextVx,
          rotation: (ball.rotation || 0) + (ball.vr || 0),
          progress: ball.progress + 0.03
        };
      }

      const newProgress = ball.progress + 0.03;
      const t = newProgress;
      const curve = 4 * t * (1 - t);

      const startX = this.gameSize.width * 0.95;
      const startY = this.gameSize.height * 0.5;

      const newX = startX + (ball.targetX - startX) * t;
      const newY = startY + (ball.targetY - startY) * t - curve * 100;

      return { ...ball, x: newX, y: newY, progress: newProgress };
    }).filter(ball => ball.isVisible || ball.progress < 2.6);
  }



  initSounds() {
    if (isPlatformBrowser(this.platformId)) {
      this.harlemShakeSound = new Howl({
        src: ['/assets/sounds/harlem-shake.mp3']
      });
    }
  }

  soltarConfetes() {
    this.isCelebrating = true;
    this.canDrag = false;

    // Gera posições aleatórias para a "dança"
    this.users.forEach(u => {
      this.userOffsets[u.id] = {
        x: (Math.random() - 0.5) * 200,
        y: (Math.random() - 0.5) * 200
      };
    });

    confetti({
      particleCount: 300,
      spread: 180,
      origin: { x: 0.5, y: 0.5 },
      colors: ['#ff0', '#0f0', '#0ff']
    });

    if (this.celebrationSound && !this.isMuted) {
      this.celebrationSound.play();
    }

    if (this.harlemShakeSound && !this.isMuted) {
      this.harlemShakeSound.play();
    }

    // Após 5 segundos, para de tremer mas mantém a posição e permite arrastar
    setTimeout(() => {
      this.isCelebrating = false;
      this.canDrag = true;
      this.harlemShakeSound?.fade(1, 0, 1000);
      setTimeout(() => this.harlemShakeSound?.stop(), 1000);
    }, 5000);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    localStorage.setItem('poker-muted', JSON.stringify(this.isMuted));
    if (this.isMuted) {
      this.harlemShakeSound?.stop();
    }
  }

  loadMutePreference() {
    if (typeof localStorage !== 'undefined') {
      const muted = localStorage.getItem('poker-muted');
      if (muted) {
        this.isMuted = JSON.parse(muted);
      }
    }
  }

  onMouseDown(event: MouseEvent, userId: string) {
    if (!this.canDrag) return;
    this.draggingUserId = userId;
    this.dragStartMouse = { x: event.clientX, y: event.clientY };
    const currentOffset = this.userOffsets[userId] || { x: 0, y: 0 };
    this.dragStartOffset = { ...currentOffset };
    event.preventDefault();
  }

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    if (!this.draggingUserId) return;

    const dx = event.clientX - this.dragStartMouse.x;
    const dy = event.clientY - this.dragStartMouse.y;

    this.userOffsets[this.draggingUserId] = {
      x: this.dragStartOffset.x + dx,
      y: this.dragStartOffset.y + dy
    };
  }

  @HostListener('window:mouseup')
  onMouseUp() {
    this.draggingUserId = null;
  }

  getUserOffset(userId: string) {
    const offset = this.userOffsets[userId];
    if (!offset) return 'translate(0px, 0px)';
    return `translate(${offset.x}px, ${offset.y}px)`;
  }

}