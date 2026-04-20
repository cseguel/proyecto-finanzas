import { Injectable } from '@angular/core';
import { Messaging, getToken, onMessage } from '@angular/fire/messaging';
import { Firestore, doc, setDoc, getDoc, deleteDoc } from '@angular/fire/firestore';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  constructor(
    private messaging: Messaging,
    private firestore: Firestore,
  ) {}

  /** Pide permiso, obtiene token FCM y lo guarda en Firestore */
  async activar(profile: string): Promise<boolean> {
    if (!('Notification' in window)) return false;
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return false;
      const token = await getToken(this.messaging, { vapidKey: environment.vapidKey });
      if (!token) return false;
      await this.guardarToken(profile, token);
      return true;
    } catch (e) {
      console.error('Error activando notificaciones:', e);
      return false;
    }
  }

  /** Elimina el token de Firestore (desactiva notificaciones) */
  async desactivar(profile: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'fcm_tokens', this.clave(profile)));
  }

  /** Verifica si el usuario tiene notificaciones activas */
  async estaActivo(profile: string): Promise<boolean> {
    if (!('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;
    const snap = await getDoc(doc(this.firestore, 'fcm_tokens', this.clave(profile)));
    return snap.exists();
  }

  /** Escucha mensajes cuando la app está en primer plano */
  escucharForeground(): void {
    onMessage(this.messaging, (payload) => {
      const title = payload.notification?.title ?? '📅 Evento hoy';
      const body  = payload.notification?.body  ?? '';
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    });
  }

  private async guardarToken(profile: string, token: string): Promise<void> {
    await setDoc(doc(this.firestore, 'fcm_tokens', this.clave(profile)), {
      token,
      profile,
      updatedAt: new Date().toISOString(),
    });
  }

  private clave(profile: string): string {
    return profile.replace(/ /g, '_');
  }
}
