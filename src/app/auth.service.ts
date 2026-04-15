import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const AUTH_KEY = 'finanzas-auth-user';

const CREDENTIALS: Record<string, { clave: string; perfil: string }> = {
  carlos: { clave: '2018', perfil: 'Carlos Seguel' },
  kathy:  { clave: '2018', perfil: 'Katherine San Cristobal' },
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _loggedIn = new BehaviorSubject<boolean>(!!localStorage.getItem(AUTH_KEY));
  loggedIn$ = this._loggedIn.asObservable();

  login(usuario: string, clave: string): string | null {
    const user = usuario.toLowerCase().trim();
    const cred = CREDENTIALS[user];
    if (cred && cred.clave === clave) {
      localStorage.setItem(AUTH_KEY, user);
      this._loggedIn.next(true);
      return cred.perfil;
    }
    return null;
  }

  logout(): void {
    localStorage.removeItem(AUTH_KEY);
    this._loggedIn.next(false);
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem(AUTH_KEY);
  }

  getLoggedUser(): string | null {
    return localStorage.getItem(AUTH_KEY);
  }

  getPerfilDelUsuario(usuario: string): string | null {
    return CREDENTIALS[usuario]?.perfil ?? null;
  }
}
