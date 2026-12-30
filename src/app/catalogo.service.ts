import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { IndiceCatalogo, ProductoCatalogo, indexar } from './catalogo.util';

/** Catálogo de parfums.cl, el mismo para buscar y para armar pedidos. */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  constructor(private http: HttpClient) {}

  cargar(): Observable<IndiceCatalogo> {
    return this.http.get<ProductoCatalogo[]>('/assets/precios-parfums.json').pipe(map(indexar));
  }
}
