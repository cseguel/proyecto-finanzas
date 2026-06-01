import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { BiometricService } from './biometric.service';

@Component({
  selector: 'app-lockscreen',
  templateUrl: './lockscreen.component.html',
  styleUrls: ['./lockscreen.component.scss'],
})
export class LockscreenComponent implements OnInit {
  @Input() userId = '';
  @Input() userName = '';
  @Input() userPhoto = '';
  @Output() unlocked = new EventEmitter<void>();
  @Output() logoutRequest = new EventEmitter<void>();

  checking = false;
  failed = false;
  bioAvailable = false;

  constructor(private bio: BiometricService) {}

  async ngOnInit(): Promise<void> {
    this.bioAvailable = await this.bio.isAvailable();
    if (this.bioAvailable && this.bio.isRegistered(this.userId)) {
      setTimeout(() => this.tryBiometric(), 400);
    }
  }

  async tryBiometric(): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    this.failed = false;
    const ok = await this.bio.verify(this.userId);
    this.checking = false;
    if (ok) {
      this.unlocked.emit();
    } else {
      this.failed = true;
    }
  }

  doLogout(): void {
    this.logoutRequest.emit();
  }
}
