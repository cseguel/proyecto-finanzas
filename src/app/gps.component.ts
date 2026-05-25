import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  NgZone,
} from '@angular/core';
import {
  Firestore,
  doc,
  setDoc,
  onSnapshot,
  Unsubscribe,
  serverTimestamp,
} from '@angular/fire/firestore';
import { FinanzasService } from './finanzas.service';
import * as L from 'leaflet';

// Fix default icon - usar DivIcon custom en lugar de imágenes externas
L.Marker.prototype.options.icon = L.divIcon({
  className: '',
  html: `<div style="background:#6366f1;width:12px;height:12px;border-radius:50%;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.4)"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

export interface GpsData {
  lat: number;
  lng: number;
  timestamp?: any;
  activo: boolean;
}

@Component({
  selector: 'app-gps',
  templateUrl: './gps.component.html',
  styleUrls: ['./gps.component.scss'],
})
export class GpsComponent implements OnInit, AfterViewInit, OnDestroy {
  // Identificadores
  usuarioActual: string = ''; // 'carlos' o 'kathy'
  usuarioPareja: string = '';
  nombreActual: string = '';
  nombrePareja: string = '';

  // Estado
  compartiendo = false;
  cargandoUbicacion = false;
  errorGeo: string | null = null;
  ultimaActualizacion: Date | null = null;
  parejaActiva = false;
  parejaUltimaVez: Date | null = null;

  // Leaflet
  private map!: L.Map;
  private markerYo!: L.Marker;
  private markerPareja!: L.Marker;
  private mapInitialized = false;

  // Geolocation watcher
  private watchId: number | null = null;

  // Firestore listener
  private unsub: Unsubscribe | null = null;

  // Mi ubicación actual
  miLat: number | null = null;
  miLng: number | null = null;

  constructor(
    private firestore: Firestore,
    private finanzasService: FinanzasService,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    const perfil = this.finanzasService.getActiveProfile();
    if (perfil === 'Carlos Seguel') {
      this.usuarioActual = 'carlos';
      this.usuarioPareja = 'kathy';
      this.nombreActual = 'Carlos';
      this.nombrePareja = 'Kathy';
    } else {
      this.usuarioActual = 'kathy';
      this.usuarioPareja = 'carlos';
      this.nombreActual = 'Kathy';
      this.nombrePareja = 'Carlos';
    }

    // Escuchar ubicación de la pareja en tiempo real
    this.escucharPareja();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.inicializarMapa(), 300);
  }

  ngOnDestroy(): void {
    this.detenerCompartir();
    if (this.unsub) this.unsub();
    if (this.map) this.map.remove();
  }

  private inicializarMapa(): void {
    const contenedor = document.getElementById('mapa-gps');
    if (!contenedor) return;

    this.map = L.map('mapa-gps', {
      center: [-33.4569, -70.6483], // Santiago, Chile por defecto
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(this.map);

    this.mapInitialized = true;

    // Si ya tenemos ubicación de la pareja, mostrarla
    this.actualizarMapaPareja();
  }

  // ─── Compartir mi ubicación ───────────────────────────────────────────

  toggleCompartir(): void {
    if (this.compartiendo) {
      this.detenerCompartir();
    } else {
      this.iniciarCompartir();
    }
  }

  private iniciarCompartir(): void {
    if (!navigator.geolocation) {
      this.errorGeo = 'Tu navegador no soporta geolocalización.';
      return;
    }
    this.cargandoUbicacion = true;
    this.errorGeo = null;

    const opciones: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 15000,
    };

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        this.ngZone.run(() => {
          this.cargandoUbicacion = false;
          this.compartiendo = true;
          this.miLat = pos.coords.latitude;
          this.miLng = pos.coords.longitude;
          this.ultimaActualizacion = new Date();
          this.guardarEnFirestore(pos.coords.latitude, pos.coords.longitude);
          this.actualizarMarkerYo(pos.coords.latitude, pos.coords.longitude);
        });
      },
      (err) => {
        this.ngZone.run(() => {
          this.cargandoUbicacion = false;
          switch (err.code) {
            case err.PERMISSION_DENIED:
              this.errorGeo = 'Permiso de ubicación denegado. Habilítalo en la configuración del navegador.';
              break;
            case err.POSITION_UNAVAILABLE:
              this.errorGeo = 'Ubicación no disponible. Verifica tu GPS.';
              break;
            case err.TIMEOUT:
              this.errorGeo = 'Tiempo agotado al obtener la ubicación.';
              break;
            default:
              this.errorGeo = 'Error al obtener la ubicación.';
          }
        });
      },
      opciones
    );
  }

  private detenerCompartir(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.compartiendo = false;

    // Marcar como inactivo en Firestore
    const ref = doc(this.firestore, 'gps', this.usuarioActual);
    setDoc(ref, { activo: false }, { merge: true }).catch(() => {});
  }

  private async guardarEnFirestore(lat: number, lng: number): Promise<void> {
    try {
      const ref = doc(this.firestore, 'gps', this.usuarioActual);
      await setDoc(ref, {
        lat,
        lng,
        timestamp: serverTimestamp(),
        activo: true,
      });
    } catch (e) {
      // silencioso para no interrumpir la UX
    }
  }

  // ─── Escuchar ubicación de la pareja ─────────────────────────────────

  parejaLat: number | null = null;
  parejaLng: number | null = null;

  private escucharPareja(): void {
    const ref = doc(this.firestore, 'gps', this.usuarioPareja);
    this.unsub = onSnapshot(ref, (snapshot) => {
      this.ngZone.run(() => {
        if (snapshot.exists()) {
          const data = snapshot.data() as GpsData;
          this.parejaActiva = data.activo;
          this.parejaLat = data.lat;
          this.parejaLng = data.lng;
          if (data.timestamp?.toDate) {
            this.parejaUltimaVez = data.timestamp.toDate();
          }
          this.actualizarMapaPareja();
        } else {
          this.parejaActiva = false;
        }
      });
    });
  }

  // ─── Mapa ─────────────────────────────────────────────────────────────

  private actualizarMarkerYo(lat: number, lng: number): void {
    if (!this.mapInitialized) return;

    if (this.markerYo) {
      this.markerYo.setLatLng([lat, lng]);
    } else {
      this.markerYo = L.marker([lat, lng], {
        icon: this.crearIconoPersonalizado('#6366f1', '😊'),
        title: `Yo (${this.nombreActual})`,
      })
        .addTo(this.map)
        .bindPopup(`<b>📍 ${this.nombreActual} (tú)</b>`);
    }
  }

  private actualizarMapaPareja(): void {
    if (!this.mapInitialized || this.parejaLat === null || this.parejaLng === null) return;

    const lat = this.parejaLat;
    const lng = this.parejaLng;

    if (this.markerPareja) {
      this.markerPareja.setLatLng([lat, lng]);
    } else {
      this.markerPareja = L.marker([lat, lng], {
        icon: this.crearIconoPersonalizado('#ec4899', '❤️'),
        title: this.nombrePareja,
      })
        .addTo(this.map)
        .bindPopup(`<b>📍 ${this.nombrePareja}</b>`);
    }

    // Centrar el mapa en la pareja si no estoy compartiendo
    if (!this.compartiendo) {
      this.map.setView([lat, lng], 15);
    } else if (this.miLat !== null && this.miLng !== null) {
      // Mostrar ambos
      const bounds = L.latLngBounds(
        [this.miLat, this.miLng],
        [lat, lng]
      );
      this.map.fitBounds(bounds, { padding: [60, 60] });
    }
  }

  centrarEnPareja(): void {
    if (this.parejaLat !== null && this.parejaLng !== null) {
      this.map.setView([this.parejaLat, this.parejaLng], 16);
      this.markerPareja?.openPopup();
    }
  }

  centrarEnMi(): void {
    if (this.miLat !== null && this.miLng !== null) {
      this.map.setView([this.miLat, this.miLng], 16);
      this.markerYo?.openPopup();
    }
  }

  // ─── Icono personalizado con color ───────────────────────────────────

  private crearIconoPersonalizado(color: string, emoji: string): L.DivIcon {
    return L.divIcon({
      className: '',
      html: `
        <div style="
          background: ${color};
          width: 36px;
          height: 36px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          border: 3px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <span style="transform: rotate(45deg); font-size: 16px; line-height: 1;">${emoji}</span>
        </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -36],
    });
  }

  // ─── Utilidades ──────────────────────────────────────────────────────

  tiempoDesdeActualizacion(fecha: Date | null): string {
    if (!fecha) return 'Sin datos';
    const diff = Math.floor((Date.now() - fecha.getTime()) / 1000);
    if (diff < 60) return `Hace ${diff} seg`;
    if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`;
    return `Hace ${Math.floor(diff / 3600)} h`;
  }

  abrirEnGoogleMaps(lat: number | null, lng: number | null): void {
    if (lat === null || lng === null) return;
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  }
}
