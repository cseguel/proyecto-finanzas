import { Component, OnInit } from '@angular/core';
import {
  Firestore, collection, collectionData, doc, setDoc, deleteDoc,
} from '@angular/fire/firestore';
import { FinanzasService, EntradaFinanciera } from './finanzas.service';

export interface PlantillaItem {
  persona: string;
  tipo: string;
  descripcion: string;
  montoMensual: number;
  categoria: string;
  // monto personalizado guardado en Firestore (override)
  override?: number;
}

@Component({
  selector: 'app-plantilla',
  templateUrl: './plantilla.component.html',
  styleUrls: ['./plantilla.component.scss'],
})
export class PlantillaComponent implements OnInit {
  items: PlantillaItem[] = [];
  overrides: Record<string, number> = {};
  editingKey: string | null = null;
  editValue = 0;
  cargando = true;
  saved = false;

  constructor(
    private firestore: Firestore,
    public finanzasService: FinanzasService,
  ) {}

  get activeProfile(): string {
    return this.finanzasService.getActiveProfile();
  }

  private get collectionId(): string {
    return `plantillas_${this.activeProfile.replace(/\s/g, '_')}`;
  }

  ngOnInit(): void {
    const defaults = this.finanzasService.getDefaultEntriesForProfile(this.activeProfile);
    this.items = defaults.map(e => ({
      persona: e.persona,
      tipo: e.tipo,
      descripcion: e.descripcion,
      montoMensual: e.montoMensual ?? e.monto ?? 0,
      categoria: e.categoria,
    }));

    // Cargar overrides de Firestore
    const ref = collection(this.firestore, this.collectionId);
    (collectionData(ref, { idField: 'id' }) as any).subscribe((docs: any[]) => {
      this.overrides = {};
      for (const d of docs) {
        this.overrides[d.descripcion] = d.montoMensual;
      }
      this.cargando = false;
    });
  }

  getMontoActivo(item: PlantillaItem): number {
    return this.overrides[item.descripcion] ?? item.montoMensual;
  }

  isOverridden(item: PlantillaItem): boolean {
    return item.descripcion in this.overrides;
  }

  startEdit(item: PlantillaItem): void {
    this.editingKey = item.descripcion;
    this.editValue = this.getMontoActivo(item);
  }

  async confirmEdit(item: PlantillaItem): Promise<void> {
    const docRef = doc(this.firestore, this.collectionId, item.descripcion);
    if (this.editValue === item.montoMensual) {
      // Eliminar override si es igual al default
      await deleteDoc(docRef).catch(() => {});
      delete this.overrides[item.descripcion];
    } else {
      await setDoc(docRef, {
        descripcion: item.descripcion,
        tipo: item.tipo,
        persona: item.persona,
        categoria: item.categoria,
        montoMensual: this.editValue,
      });
      this.overrides[item.descripcion] = this.editValue;
    }
    this.editingKey = null;
    this.saved = true;
    setTimeout(() => this.saved = false, 2000);
  }

  async resetOverride(item: PlantillaItem): Promise<void> {
    const docRef = doc(this.firestore, this.collectionId, item.descripcion);
    await deleteDoc(docRef).catch(() => {});
    delete this.overrides[item.descripcion];
  }

  /** Los getters crean objetos nuevos en cada ciclo; sin esto se recrean las filas y se pierde el foco al editar. */
  porTitulo(_: number, g: { titulo: string }): string {
    return g.titulo;
  }

  get grupos(): { titulo: string; items: PlantillaItem[] }[] {
    const de = (tipo: string) => this.items.filter(i => i.tipo === tipo);
    return [
      { titulo: 'Gastos', items: de('Gasto') },
      { titulo: 'Ingresos', items: de('Ingreso') },
      { titulo: 'Compartidos', items: de('Compartido') },
    ];
  }
}
