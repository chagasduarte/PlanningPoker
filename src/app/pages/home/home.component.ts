import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { User } from '../../models/user.model';
import { v4 as uuidv4 } from 'uuid';
import { CommonModule } from '@angular/common';
import { GoogleAnalyticsService } from '../../services/google-analytics.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    FormsModule,
    CommonModule
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  name = '';
  user!: User;
  selectedRole!: 'voter' | 'observer';

  @Output() roleSelected = new EventEmitter<'voter' | 'observer'>();
  constructor(private router: Router, private readonly googleAnalyticsService: GoogleAnalyticsService) {
    this.selectedRole = 'voter';
  }
  ngOnInit(): void {
    if (typeof localStorage != 'undefined') {
      const jsonuser = localStorage.getItem("poker-user");
      if(jsonuser){
        window.location.href = '/room'
      }
    }
  }

  enterRoom() {
    if (this.name == ""){
      this.name = "Desmamado";
    }
    if (typeof localStorage != 'undefined') {
      this.user = {
        id: "",
        name: this.name,
        role: this.selectedRole
      }
      
      localStorage.setItem('poker-user', JSON.stringify(this.user));
    }
    this.router.navigate(['/room'] );
    this.googleAnalyticsService.event("Entrar", {nome: this.name, type: this.selectedRole})
  }

  selectRole(role: 'voter' | 'observer') {
    this.selectedRole = role;
  }
}


