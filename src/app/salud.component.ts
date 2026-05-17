import { Component } from '@angular/core';

export interface Clinica {
  nombre: string;
  tipo?: string;
  cobertura?: string;
  copago?: string;
}

export interface SeccionSalud {
  titulo: string;
  icono: string;
  color: string;
  clinicas: Clinica[];
  nota?: string;
}

export interface PlanSalud {
  persona: string;
  isapre: string;
  plan: string;
  codigo: string;
  modalidad: string;
  topeAnual: string;
  colorAvatar: string;
  iniciales: string;
  telefono: string;
  telefonoUrgencias: string;
  secciones: SeccionSalud[];
}

@Component({
  selector: 'app-salud',
  templateUrl: './salud.component.html',
  styleUrls: ['./salud.component.scss'],
})
export class SaludComponent {
  tabActivo: 'carlos' | 'kathy' = 'carlos';

  planes: Record<'carlos' | 'kathy', PlanSalud> = {
    carlos: {
      persona: 'Carlos',
      isapre: 'Colmena',
      plan: 'Colmena Blue C',
      codigo: 'BUC1248070',
      modalidad: 'Prestadores Preferentes',
      topeAnual: '7.500 UF',
      colorAvatar: 'from-indigo-500 to-indigo-700',
      iniciales: 'CS',
      telefono: '2 3322 3000',
      telefonoUrgencias: '800 633 444',
      secciones: [
        {
          titulo: 'Urgencias (cobertura preferente)',
          icono: 'emergency',
          color: 'red',
          nota: 'Cobertura preferente directa. Sin copago fijo — se bonifica cada ítem según el plan.',
          clinicas: [
            { nombre: 'Clínica Dávila Vespucio', cobertura: 'Preferente' },
            { nombre: 'Clínica RedSalud Santiago', cobertura: 'Preferente' },
            { nombre: 'Clínica RedSalud Providencia', cobertura: 'Preferente' },
            { nombre: 'Clínica BUPA Santiago', cobertura: 'Preferente' },
          ],
        },
        {
          titulo: 'Urgencia Integral (copago fijo)',
          icono: 'local_hospital',
          color: 'orange',
          nota: 'Se paga un monto fijo único por toda la atención de urgencia. Simple = sin imágenes complejas; Compleja = con scanner, ecografía, resonancia, endoscopías o riesgo vital.',
          clinicas: [
            { nombre: 'Clínica Dávila Recoleta', copago: 'Simple: 1 UF  ·  Compleja: 2,8 UF' },
            { nombre: 'Clínica Indisa (Providencia y Maipú)', copago: 'Simple: 1,5 UF  ·  Compleja: 4 UF' },
            { nombre: 'Clínica RedSalud Vitacura', copago: 'Simple: 1,1 UF  ·  Compleja: 2,8 UF' },
          ],
        },
        {
          titulo: 'Hospitalización preferente',
          icono: 'bed',
          color: 'blue',
          nota: 'Cobertura sobre habitación individual estándar. Solo con médicos staff en convenio.',
          clinicas: [
            { nombre: 'Clínica RedSalud Providencia', cobertura: '90%' },
            { nombre: 'Clínica RedSalud Santiago', cobertura: '90%' },
            { nombre: 'Clínica Dávila Recoleta', cobertura: '80%' },
            { nombre: 'Clínica Dávila Vespucio', cobertura: '80%' },
            { nombre: 'Clínica BUPA Santiago', cobertura: '80%' },
            { nombre: 'Clínica Indisa (Providencia y Maipú)', cobertura: '80%' },
            { nombre: 'Clínica RedSalud Vitacura', cobertura: '60%' },
          ],
        },
        {
          titulo: 'Consultas y atenciones ambulatorias',
          icono: 'stethoscope',
          color: 'green',
          nota: 'Solo con médicos en convenio de atención preferente.',
          clinicas: [
            { nombre: 'Centros Médicos RedSalud (RM)', cobertura: '70%' },
            { nombre: 'Centros Médicos Integramédica (RM)', cobertura: '70%' },
            { nombre: 'Clínica Dávila Recoleta', cobertura: '70%' },
            { nombre: 'Clínica Dávila Vespucio', cobertura: '70%' },
            { nombre: 'Clínica RedSalud Providencia', cobertura: '70%' },
            { nombre: 'Clínica RedSalud Santiago', cobertura: '70%' },
            { nombre: 'Clínica BUPA Santiago', cobertura: '70%' },
            { nombre: 'Clínica Indisa (Providencia y Maipú)', cobertura: '70%' },
            { nombre: 'Clínica RedSalud Vitacura', cobertura: '60%' },
          ],
        },
      ],
    },
    kathy: {
      persona: 'Kathy',
      isapre: 'Colmena',
      plan: 'Céltico 12222',
      codigo: 'CLTC12222',
      modalidad: 'Libre Elección',
      topeAnual: '4.000 UF',
      colorAvatar: 'from-pink-500 to-rose-600',
      iniciales: 'KS',
      telefono: '2 3322 3000',
      telefonoUrgencias: '800 633 444',
      secciones: [
        {
          titulo: 'Máxima cobertura — 100% (Grupos G41–G43)',
          icono: 'verified',
          color: 'green',
          nota: 'Libre elección: puedes atenderte en cualquier prestador del país. Estos tienen la mayor cobertura.',
          clinicas: [
            { nombre: 'Clínica Dávila (Santiago)' },
            { nombre: 'Clínica Vespucio (Santiago)' },
            { nombre: 'Clínica RedSalud Providencia (Santiago)' },
            { nombre: 'Clínica RedSalud Santiago' },
            { nombre: 'Clínica BUPA Santiago' },
            { nombre: 'Nueva Clínica Cordillera (Santiago)' },
            { nombre: 'Hospital Militar de Santiago' },
            { nombre: 'Clínica Tarapacá (Iquique)' },
            { nombre: 'Clínica Ciudad del Mar (Viña del Mar)' },
            { nombre: 'Clínica Bío Bío / Andes Salud Concepción' },
          ],
        },
        {
          titulo: 'Buena cobertura — 100% (Grupo G44)',
          icono: 'thumb_up',
          color: 'blue',
          nota: 'Cobertura completa sin tope anual para la mayoría de prestaciones.',
          clinicas: [
            { nombre: 'Clínica RedSalud Vitacura (Santiago)' },
            { nombre: 'Hospital Clínico U. Católica (Santiago)' },
            { nombre: 'Fundación Arturo López Pérez (Santiago)' },
            { nombre: 'Clínica BUPA Antofagasta' },
            { nombre: 'Clínica BUPA Reñaca' },
            { nombre: 'Clínica Sanatorio Alemán (Concepción)' },
            { nombre: 'Clínica Alemana Temuco / Valdivia / Osorno' },
          ],
        },
        {
          titulo: 'Cobertura media — 80% (Grupo G45)',
          icono: 'info',
          color: 'amber',
          nota: 'Buena cobertura pero mayor copago que los grupos anteriores.',
          clinicas: [
            { nombre: 'Clínica San Carlos de Apoquindo (Santiago)' },
            { nombre: 'Clínica Universidad Católica (Santiago)' },
            { nombre: 'Clínica Universidad de los Andes (Santiago)' },
            { nombre: 'Clínica MEDS (Santiago)' },
          ],
        },
        {
          titulo: 'Cobertura menor — 60% (Grupo G46)',
          icono: 'warning',
          color: 'red',
          nota: 'Mayor copago personal. Incluye todos los prestadores no listados en otros grupos.',
          clinicas: [
            { nombre: 'Clínica Alemana (Santiago)' },
            { nombre: 'Clínica Las Condes (Santiago)' },
            { nombre: 'Todos los no incluidos en otros grupos', tipo: 'Nacional' },
          ],
        },
      ],
    },
  };

  get planActivo(): PlanSalud {
    return this.planes[this.tabActivo];
  }

  formatTel(tel: string): string {
    return tel.replace(/\s/g, '');
  }

  colorClass(color: string, tipo: 'bg' | 'text' | 'border' | 'badge'): string {
    const map: Record<string, Record<string, string>> = {
      red:    { bg: 'bg-red-500/10',    text: 'text-red-400',    border: 'border-red-500/30',    badge: 'bg-red-500/20 text-red-300' },
      orange: { bg: 'bg-orange-500/10', text: 'text-orange-400', border: 'border-orange-500/30', badge: 'bg-orange-500/20 text-orange-300' },
      blue:   { bg: 'bg-blue-500/10',   text: 'text-blue-400',   border: 'border-blue-500/30',   badge: 'bg-blue-500/20 text-blue-300' },
      green:  { bg: 'bg-emerald-500/10',text: 'text-emerald-400',border: 'border-emerald-500/30',badge: 'bg-emerald-500/20 text-emerald-300' },
      amber:  { bg: 'bg-amber-500/10',  text: 'text-amber-400',  border: 'border-amber-500/30',  badge: 'bg-amber-500/20 text-amber-300' },
    };
    return map[color]?.[tipo] ?? '';
  }
}
