import { Injectable } from '@angular/core';
import {
  Auth,
  signInWithEmailAndPassword,
  signOut,
  authState,
} from '@angular/fire/auth';
import { Observable, map } from 'rxjs';

// Mapeo email → nombre de perfil (la única fuente de verdad)
const EMAIL_TO_PROFILE: Record<string, string> = {
  'carlos.seguel94@gmail.com':    'Carlos Seguel',
  'kathysancristobal@gmail.com':  'Katherine San Cristobal',
};

// Mapeo clave de perfil → email (para el login por selector de perfil)
const KEY_TO_EMAIL: Record<string, string> = {
  carlos: 'carlos.seguel94@gmail.com',
  kathy:  'kathysancristobal@gmail.com',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  loggedIn$: Observable<boolean>;

  constructor(private auth: Auth) {
    this.loggedIn$ = authState(this.auth).pipe(map(u => !!u));
  }

  /** Recibe la clave corta ('carlos'|'kathy') y la contraseña ingresada. */
  async login(usuarioKey: string, password: string): Promise<string | null> {
    const email = KEY_TO_EMAIL[usuarioKey.toLowerCase().trim()];
    if (!email) return null;
    try {
      const cred = await signInWithEmailAndPassword(this.auth, email, password);
      return EMAIL_TO_PROFILE[cred.user.email ?? ''] ?? null;
    } catch {
      return null;
    }
  }

  logout(): void {
    signOut(this.auth);
  }

  isLoggedIn(): boolean {
    return !!this.auth.currentUser;
  }

  /** Devuelve el email del usuario autenticado actualmente. */
  getLoggedUser(): string | null {
    return this.auth.currentUser?.email ?? null;
  }

  /** Devuelve el email asociado a una clave de perfil ('carlos' | 'kathy'). */
  getEmailForKey(key: string): string | null {
    return KEY_TO_EMAIL[key.toLowerCase().trim()] ?? null;
  }

  /** Dado un email, devuelve el nombre de perfil. */
  getPerfilDelUsuario(email: string): string | null {
    return EMAIL_TO_PROFILE[email] ?? null;
  }
}
