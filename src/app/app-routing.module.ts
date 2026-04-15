import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { EntryComponent } from './entry.component';
import { VisualizationComponent } from './visualization.component';
import { TotalesComponent } from './totales.component';

const routes: Routes = [
  { path: '', redirectTo: 'visualizar', pathMatch: 'full' },
  { path: 'ingresar', component: EntryComponent },
  { path: 'visualizar', component: VisualizationComponent },
  { path: 'totales', component: TotalesComponent },
  { path: '**', redirectTo: 'visualizar' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
