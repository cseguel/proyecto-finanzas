import { Component, OnInit } from '@angular/core';
import { Firestore, collection, collectionData, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { CatalogoService } from './catalogo.service';
import { GrupoCatalogo, IndiceCatalogo, ProductoCatalogo, buscarEnCatalogo, nombreBase, normalizar } from './catalogo.util';
import { Perfume } from './perfumes.component';

const MAXIMO = 30;

@Component({
  selector: 'app-buscar-perfume',
  templateUrl: './buscar-perfume.component.html',
  styleUrls: ['./buscar-perfume.component.scss'],
})
export class BuscarPerfumeComponent implements OnInit {
  texto = '';
  grupos: GrupoCatalogo[] = [];
  total = 0;
  estado: 'cargando' | 'listo' | 'error' = 'cargando';
  readonly coleccion$: Observable<Perfume[]>;
  private indice: IndiceCatalogo = [];

  constructor(firestore: Firestore, private catalogo: CatalogoService) {
    const q = query(collection(firestore, 'perfumes'), where('persona', '==', 'Katherine San Cristobal'));
    this.coleccion$ = collectionData(q) as Observable<Perfume[]>;
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.estado = 'cargando';
    this.catalogo.cargar().subscribe({
      next: indice => { this.indice = indice; this.estado = 'listo'; this.buscar(this.texto); },
      error: () => (this.estado = 'error'),
    });
  }

  buscar(texto: string): void {
    this.texto = texto;
    const todos = buscarEnCatalogo(this.indice, texto);
    this.total = todos.length;
    this.grupos = todos.slice(0, MAXIMO);
  }

  enColeccion(lista: Perfume[], g: GrupoCatalogo): Perfume[] {
    const nombres = g.productos.map(p => nombreBase(p.nombre));
    return lista.filter(x => nombres.includes(normalizar(x.nombre)));
  }

  porCodigo(_: number, g: GrupoCatalogo): string {
    return g.codigo;
  }

  porLink(_: number, p: ProductoCatalogo): string {
    return p.link;
  }
}
