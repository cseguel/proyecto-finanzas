import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { EntryComponent } from './entry.component';
import { VisualizationComponent } from './visualization.component';
import { TotalesComponent } from './totales.component';
import { CobranzasComponent } from './cobranzas.component';
import { EventosComponent } from './eventos.component';
import { PerfumesComponent } from './perfumes.component';
import { PedidosPerfumesComponent } from './pedidos-perfumes.component';
import { BuscarPerfumeComponent } from './buscar-perfume.component';

const routes: Routes = [
  { path: '', redirectTo: 'visualizar', pathMatch: 'full' },
  { path: 'ingresar', component: EntryComponent },
  { path: 'visualizar', component: VisualizationComponent },
  { path: 'totales', component: TotalesComponent },
  { path: 'cobranzas', component: CobranzasComponent },
  { path: 'eventos', component: EventosComponent },
  { path: 'perfumes', component: PerfumesComponent },
  { path: 'perfumes/pedidos', component: PedidosPerfumesComponent },
  { path: 'perfumes/buscar', component: BuscarPerfumeComponent },
  { path: '**', redirectTo: 'visualizar' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
