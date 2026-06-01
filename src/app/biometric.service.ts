import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BiometricService {

  async isAvailable(): Promise<boolean> {
    if (!window.PublicKeyCredential) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  async register(userId: string): Promise<boolean> {
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'NuestrApp', id: window.location.hostname },
          user: {
            id: new TextEncoder().encode(userId),
            name: userId,
            displayName: userId,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },   // ES256
            { type: 'public-key', alg: -257 },  // RS256
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          timeout: 60000,
        },
      }) as PublicKeyCredential | null;

      if (cred) {
        localStorage.setItem(`napp-bio-${userId}`, cred.id);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Biometric register error:', e);
      return false;
    }
  }

  async verify(userId: string): Promise<boolean> {
    const credId = localStorage.getItem(`napp-bio-${userId}`);
    if (!credId) return false;
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const result = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: window.location.hostname,
          allowCredentials: [{
            type: 'public-key',
            id: this.base64urlToBuffer(credId),
            transports: ['internal'],
          }],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      return !!result;
    } catch (e) {
      console.error('Biometric verify error:', e);
      return false;
    }
  }

  isRegistered(userId: string): boolean {
    return !!localStorage.getItem(`napp-bio-${userId}`);
  }

  unregister(userId: string): void {
    localStorage.removeItem(`napp-bio-${userId}`);
  }

  private base64urlToBuffer(base64url: string): ArrayBuffer {
    const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
    const binary = atob(padded);
    const buf = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
    return buf.buffer;
  }
}
