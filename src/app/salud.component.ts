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
      telefono: '2 3322 3000',
      telefonoUrgencias: '800 633 444',
      secciones: [
        {
          titulo: 'Urgencias (cobertura preferente)',
          icono: 'emergency',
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
      telefono: '2 3322 3000',
      telefonoUrgencias: '800 633 444',
      secciones: [
        {
          titulo: 'Urgencias — ir a clínicas 100% (G41–G44)',
          icono: 'emergency',
          nota: 'Plan Libre Elección: puedes ir a cualquier clínica del país. Para urgencias, prioriza las de grupos G41–G44 donde la cobertura es 100% sin tope.',
          clinicas: [
            { nombre: 'Clínica Dávila Recoleta', cobertura: '100%' },
            { nombre: 'Clínica Dávila Vespucio', cobertura: '100%' },
            { nombre: 'Clínica BUPA Santiago', cobertura: '100%' },
            { nombre: 'Clínica RedSalud Providencia', cobertura: '100%' },
            { nombre: 'Clínica RedSalud Santiago', cobertura: '100%' },
            { nombre: 'Clínica Vespucio', cobertura: '100%' },
            { nombre: 'Nueva Clínica Cordillera', cobertura: '100%' },
            { nombre: 'Clínica RedSalud Vitacura', cobertura: '100%' },
          ],
        },
        {
          titulo: 'Hospitalización',
          icono: 'bed',
          nota: 'La cobertura aplica sobre habitación individual estándar. Grupos G41–G44 dan 100%, G45 da 80% y G46 da 60%.',
          clinicas: [
            { nombre: 'Clínica Dávila / Vespucio / BUPA / RedSalud', cobertura: '100%', tipo: 'Grupos G41–G44' },
            { nombre: 'Clínica RedSalud Vitacura / Hosp. UC / F. López Pérez', cobertura: '100%', tipo: 'Grupo G44' },
            { nombre: 'Clínica San Carlos Apoquindo / UC / U. de los Andes / MEDS', cobertura: '80%', tipo: 'Grupo G45' },
            { nombre: 'Clínica Alemana / Las Condes / otros', cobertura: '60%', tipo: 'Grupo G46' },
          ],
        },
        {
          titulo: 'Consultas y atenciones ambulatorias',
          icono: 'stethoscope',
          nota: 'Cobertura del 90% en todos los prestadores del país, sin tope anual. Puedes atenderte donde quieras.',
          clinicas: [
            { nombre: 'Cualquier médico o centro médico del país', cobertura: '90%' },
            { nombre: 'Consulta médica, psiquiátrica y/o psicológica', cobertura: '90%', tipo: 'Tope: 0,8 UF por consulta' },
            { nombre: 'Kinesiología / Fisioterapia / Terapia Ocupacional', cobertura: '90%', tipo: 'Tope: 2,2 AC' },
            { nombre: 'Procedimientos e Imagenología', cobertura: '90%' },
            { nombre: 'Exámenes de Laboratorio', cobertura: '90%' },
            { nombre: 'Honorarios Médico Quirúrgicos', cobertura: '100%', tipo: 'Tope: 17 AC' },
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
}
