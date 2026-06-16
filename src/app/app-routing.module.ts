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
import { EstadoCuentaComponent } from './estado-cuenta.component';
import { PerfumesTotalesComponent } from './perfumes-totales.component';
import { CumpleanosComponent } from './cumpleanos.component';
import { NotasComponent } from './notas.component';
import { HomeComponent } from './home.component';
import { SaludComponent } from './salud.component';
import { SegurosComponent } from './seguros.component';
import { GpsComponent } from './gps.component';
import { MetasComponent } from './metas.component';
import { PlantillaComponent } from './plantilla.component';
import { CasaNuevaComponent } from './casa-nueva.component';

const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent },
  { path: 'finanzas', component: VisualizationComponent },
  { path: 'ingresar', component: EntryComponent },
  { path: 'visualizar', redirectTo: 'finanzas', pathMatch: 'full' },
  { path: 'totales', component: TotalesComponent },
  { path: 'cobranzas', component: CobranzasComponent },
  { path: 'eventos', component: EventosComponent },
  { path: 'perfumes', component: PerfumesComponent },
  { path: 'perfumes/pedidos', component: PedidosPerfumesComponent },
  { path: 'perfumes/totales', component: PerfumesTotalesComponent },
  { path: 'perfumes/buscar', component: BuscarPerfumeComponent },
  { path: 'estado-cuenta', component: EstadoCuentaComponent },
  { path: 'cumpleanos', component: CumpleanosComponent },
  { path: 'notas', component: NotasComponent },
  { path: 'salud', component: SaludComponent },
  { path: 'seguros', component: SegurosComponent },
  { path: 'gps', component: GpsComponent },
  { path: 'metas', component: MetasComponent },
  { path: 'casa-nueva', component: CasaNuevaComponent },
  { path: 'plantilla', component: PlantillaComponent },
  { path: '**', redirectTo: 'visualizar' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
