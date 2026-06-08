import { NgModule, LOCALE_ID } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { registerLocaleData } from '@angular/common';
import localeEsCL from '@angular/common/locales/es-CL';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { EntryComponent } from './entry.component';
import { VisualizationComponent } from './visualization.component';
import { LoginComponent } from './login.component';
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
import { LockscreenComponent } from './lockscreen.component';
import { provideFirebaseApp, initializeApp } from '@angular/fire/app';
import { provideAuth, getAuth } from '@angular/fire/auth';
import { provideFirestore, getFirestore } from '@angular/fire/firestore';
import { provideMessaging, getMessaging } from '@angular/fire/messaging';
import { environment } from '../environments/environment';

registerLocaleData(localeEsCL);

@NgModule({
  declarations: [AppComponent, EntryComponent, VisualizationComponent, LoginComponent, TotalesComponent, CobranzasComponent, EventosComponent, PerfumesComponent, PedidosPerfumesComponent, BuscarPerfumeComponent, EstadoCuentaComponent, PerfumesTotalesComponent, CumpleanosComponent, NotasComponent, HomeComponent, SaludComponent, SegurosComponent, GpsComponent, MetasComponent, PlantillaComponent, LockscreenComponent, CasaNuevaComponent],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    FormsModule,
    HttpClientModule,
    DragDropModule,
    AppRoutingModule,
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => getAuth()),
    provideFirestore(() => getFirestore()),
    provideMessaging(() => getMessaging()),
  ],
  providers: [{ provide: LOCALE_ID, useValue: 'es-CL' }],
  bootstrap: [AppComponent],
})
export class AppModule {}
