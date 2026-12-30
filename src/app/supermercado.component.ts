import { Component, OnDestroy, OnInit } from '@angular/core';
import { NgForm } from '@angular/forms';
import { Firestore, addDoc, collection, collectionData, deleteDoc, doc, updateDoc, writeBatch } from '@angular/fire/firestore';
import { Observable, Subscription } from 'rxjs';
import { FinanzasService } from './finanzas.service';

export interface ItemSuper {
  id?: string;
  nombre: string;
  cantidad: string;
  /** falta: por comprar. carro: ya está en el carro. guardado: compra terminada, queda como sugerencia. */
  estado: 'falta' | 'carro' | 'guardado';
  agregadoPor: string;
  agregadoEn: number;
  veces: number;
}

const COLECCION = 'supermercado';

/** Lista de supermercado compartida entre los dos. */
@Component({
  selector: 'app-supermercado',
  templateUrl: './supermercado.component.html',
})
export class SupermercadoComponent implements OnInit, OnDestroy {
  items: ItemSuper[] = [];
  cargando = true;
  texto = '';
  aviso = '';

  editando: ItemSuper | null = null;
  form = { nombre: '', cantidad: '' };

  private sub = new Subscription();

  constructor(private firestore: Firestore, private finanzasService: FinanzasService) {}

  ngOnInit(): void {
    const datos = collectionData(collection(this.firestore, COLECCION), { idField: 'id' }) as Observable<ItemSuper[]>;
    this.sub.add(datos.subscribe({
      next: items => {
        this.items = items.sort((a, b) => b.agregadoEn - a.agregadoEn || a.nombre.localeCompare(b.nombre));
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.aviso = 'No se pudo cargar la lista. Cierra la app y ábrela de nuevo.';
      },
    }));
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  get faltan(): ItemSuper[] { return this.items.filter(i => i.estado === 'falta'); }
  get enCarro(): ItemSuper[] { return this.items.filter(i => i.estado === 'carro'); }

  /** Lo comprado antes, primero lo más frecuente. */
  get sugerencias(): ItemSuper[] {
    return this.items.filter(i => i.estado === 'guardado')
      .sort((a, b) => b.veces - a.veces || a.nombre.localeCompare(b.nombre)).slice(0, 15);
  }

  trackById(_: number, item: ItemSuper): string { return item.id!; }

  /** Agrega lo escrito. Acepta varias cosas separadas por comas. */
  agregar(formulario: NgForm): void {
    const nombres = this.separar(this.texto ?? '');
    if (!nombres.length) return;
    const repetidos: string[] = [];
    const vistos = new Set<string>();
    nombres.forEach((nombre, i) => {
      const clave = this.clave(nombre);
      if (vistos.has(clave)) return;
      vistos.add(clave);
      const existente = this.items.find(x => this.clave(x.nombre) === clave);
      if (existente?.estado === 'falta') {
        repetidos.push(existente.nombre);
      } else if (existente) {
        this.pedir(existente);
      } else {
        this.guardar(addDoc(collection(this.firestore, COLECCION), {
          nombre, cantidad: '', estado: 'falta', veces: 0,
          agregadoPor: this.nombreCorto, agregadoEn: Date.now() - i,
        }));
      }
    });
    this.aviso = repetidos.length
      ? `${repetidos.join(', ')} ya ${repetidos.length === 1 ? 'estaba' : 'estaban'} en la lista.` : '';
    formulario.resetForm({ texto: '' });
  }

  /** Vuelve a poner en la lista algo que se compró antes. */
  pedir(item: ItemSuper): void {
    this.actualizar(item, { estado: 'falta', cantidad: '', agregadoPor: this.nombreCorto, agregadoEn: Date.now() });
  }

  alternar(item: ItemSuper): void {
    this.actualizar(item, { estado: item.estado === 'carro' ? 'falta' : 'carro' });
  }

  terminarCompra(): void {
    const lote = writeBatch(this.firestore);
    this.enCarro.forEach(i => lote.update(doc(this.firestore, COLECCION, i.id!), { estado: 'guardado', veces: i.veces + 1 }));
    this.guardar(lote.commit());
  }

  editar(item: ItemSuper): void {
    this.editando = item;
    this.form = { nombre: item.nombre, cantidad: item.cantidad };
  }

  guardarEdicion(): void {
    const nombre = this.form.nombre.trim();
    if (!this.editando || !nombre) return;
    this.actualizar(this.editando, { nombre, cantidad: this.form.cantidad.trim() });
    this.editando = null;
  }

  eliminar(): void {
    if (!this.editando) return;
    this.guardar(deleteDoc(doc(this.firestore, COLECCION, this.editando.id!)));
    this.editando = null;
  }

  private get nombreCorto(): string { return this.finanzasService.getActiveProfile().split(' ')[0]; }

  private actualizar(item: ItemSuper, cambios: Partial<ItemSuper>): void {
    this.guardar(updateDoc(doc(this.firestore, COLECCION, item.id!), cambios));
  }

  /** No se espera la respuesta: con mala señal el cambio se ve al tiro y se envía después. */
  private guardar(operacion: Promise<unknown>): void {
    operacion.catch(() => (this.aviso = 'No se pudo guardar el cambio. Inténtalo de nuevo.'));
  }

  private separar(texto: string): string[] {
    // La coma entre números es decimal ("1,5 kg de papas") y no separa
    return texto.replace(/(\d),(?=\d)/g, '$1\u0001').split(/[,;\n]/)
      .map(t => t.replace(/\u0001/g, ',').trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .map(t => t[0].toUpperCase() + t.slice(1));
  }

  private clave(nombre: string): string {
    return nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
}
