import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

export interface CoberturaSalud {
  concepto: string;
  conPrevision: string;
  sinPrevision: string;
}

export interface AlternativaSalud {
  nombre: string;
  montoMax: string;
  deducible: string;
}

export interface CoberturaAuto {
  nombre: string;
  detalle?: string;
}

@Component({
  selector: 'app-seguros',
  templateUrl: './seguros.component.html',
  styleUrls: ['./seguros.component.scss'],
})
export class SegurosComponent implements OnInit {
  tabActivo: 'salud' | 'auto' = 'salud';
  tabPersonaSalud: 'carlos' | 'kathy' = 'carlos';

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'auto' || tab === 'salud') {
      this.tabActivo = tab;
    }
  }

  readonly alternativas: AlternativaSalud[] = [
    { nombre: 'Alternativa 1', montoMax: 'UF 5.000', deducible: 'UF 50' },
    { nombre: 'Alternativa 2', montoMax: 'UF 10.000', deducible: 'UF 100' },
    { nombre: 'Alternativa 3', montoMax: 'UF 30.000', deducible: 'UF 100' },
  ];

  tel(numero: string): string {
    return numero.replace(/\s/g, '');
  }

  /* ──────────────────── SEGURO SALUD CARLOS ──────────────────── */
  saludCarlos = {
    aseguradora: 'MetLife',
    producto: 'Seguro Catastrófico Salud',
    plan: 'Plan B — Titular + 1 carga',
    alternativa: 'Alternativa 2',
    montoMaximo: 'UF 10.000',
    deducible: 'UF 100',
    cobertura: 'Hasta los 99 años (364 días)',
    vigencia: 'Anual · renovación automática',
    contacto: '600 390 3000',
    web: 'www.metlife.cl',

    coberturasResumen: [
      { concepto: 'Hospitalización y ambulatorio Chile', conPrevision: 'Hasta 100%', sinPrevision: 'Hasta 50%' },
      { concepto: 'Hospitalización y ambulatorio extranjero', conPrevision: 'Hasta 50%', sinPrevision: 'Hasta 25%' },
      { concepto: 'Farmacias Chile', conPrevision: 'Hasta 50%', sinPrevision: 'Hasta 25%' },
      { concepto: 'Farmacias extranjero', conPrevision: 'Hasta 25%', sinPrevision: 'Hasta 12,5%' },
    ] as CoberturaSalud[],

    noCobreItems: [
      'Enfermedades psicológicas y psiquiátricas',
      'Tratamientos estéticos, cosméticos o plásticos',
      'Tratamientos dentales (exámenes, empastes, extracciones)',
      'Adicciones a drogas, alcoholismo o tabaquismo',
      'Tratamientos anticonceptivos, fertilidad e infertilidad',
      'Epidemias y pandemias',
      'Accidentes o enfermedades preexistentes',
      'Actividades o deportes riesgosos',
      'Cirugía ocular correctiva, lentes o aparatos auditivos',
      'Tratamientos preventivos (sin diagnóstico de enfermedad)',
    ],

    beneficiosExtra: [
      { titulo: 'Complicaciones del embarazo', desc: 'Cubre gastos por complicaciones (requiere 12 meses de vigencia). No aplica a hijas aseguradas.' },
      { titulo: 'Hospitalización domiciliaria', desc: 'Ampliación de cobertura hospitalaria cuando sea prescrita por médico tratante.' },
      { titulo: 'SIDA / VIH', desc: 'Cubre gastos hospitalarios, pero no ambulatorios derivados del síndrome.' },
      { titulo: 'Convenios MetLife', desc: 'Asistencia LegalChile + Descuento en Farmacias Ahumada y Cruz Verde.' },
    ],

    plazo: '60 días corridos desde emisión del documento de gasto para presentar reembolso. Los gastos previos al primer reembolso tienen 180 días para ser presentados.',
    gracia: '90 días de gracia si no puedes pagar la prima. Cobertura vigente durante ese período.',
  };

  /* ──────────────────── SEGURO AUTO CARLOS ──────────────────── */
  autoCarlos = {
    aseguradora: 'Seguros Generales Suramericana S.A.',
    corredor: 'Corredora de Seguros Ripley Ltda.',
    producto: 'SURA Pérdida Total V2',
    propuesta: 'N° 172740064',
    vehiculo: 'JAC JS4 2023 · Rojo',
    patente: 'SPXW0011',
    motor: 'N3316336',
    modalidad: 'Valor Comercial',
    vigencia: '17-03-2026 al 17-03-2027',
    primaNeta: 'UF 9,9500',
    primaBruta: 'UF 11,8405 (c/IVA)',
    cuotas: '12 cuotas de UF 0,9867',
    medioPago: 'Tarjeta Ripley (CAR S.A.)',
    deducible: 'Sin deducible',
    contactoCorredor: '800 54 20 20',
    contactoCompania: '600 411 1000',
    promo: '2 cuotas gratis (N° 3 y 12)',

    coberturas: [
      { nombre: 'Pérdida Total · Valor Comercial' },
      { nombre: 'Responsabilidad Civil · Daño Emergente', detalle: 'UF 500' },
      { nombre: 'Responsabilidad Civil · Lucro Cesante', detalle: 'UF 500' },
      { nombre: 'Responsabilidad Civil · Daño Moral', detalle: 'UF 500' },
      { nombre: 'Pérdida Total por Huelga y Terrorismo' },
      { nombre: 'Pérdida Total por Actos Maliciosos' },
      { nombre: 'Pérdida Total por Riesgos de la Naturaleza' },
      { nombre: 'Pérdida Total por Sismo' },
      { nombre: 'Pérdida Total por Granizo' },
      { nombre: 'Asiento Pasajero: Muerte Accidental', detalle: 'Tope UF 100/asiento · máx UF 500' },
      { nombre: 'Asiento Pasajero: Incapacidad Permanente', detalle: 'Tope UF 100/asiento · máx UF 500' },
      { nombre: 'Defensa Penal y Constitución de Fianzas', detalle: 'UF 50' },
      { nombre: 'Asistencia al Vehículo', detalle: 'Todo Chile (excl. islas, salvo Chiloé)' },
    ] as CoberturaAuto[],

    asistencias: [
      'Remolque o transporte del vehículo: hasta UF 10',
      'Transporte / custodia del vehículo reparado: hasta UF 8',
      'Servicio de conductor profesional: sin límite',
      'Localización y envío de piezas de recambio: sin límite',
      'Reparación in situ (cambio neumático, batería, fusibles, combustible hasta 5 L, etc.)',
      'Entrega de combustible: hasta 5 litros (dentro de 10 km del domicilio)',
    ],

    clausulas: [
      { titulo: 'Reposición vehículo nuevo', desc: 'Si el vehículo siniestrado tiene menos de 365 días y eres el primer propietario, la compañía puede ofrecerte un vehículo equivalente nuevo.' },
      { titulo: 'Pérdida Total', desc: 'Se declara cuando el costo de reparación supera el 75% del valor comercial del vehículo al momento del siniestro.' },
      { titulo: 'Ley Antiportonazo', desc: 'La compañía entrega un dispositivo GPS sin costo adicional, instalado exclusivamente por el propietario.' },
      { titulo: 'Vigencia automática', desc: 'La póliza se renueva automáticamente cada año. Puedes rechazar la renovación con al menos 10 días de anticipación.' },
    ],
  };

  get saludActivo() {
    return this.saludCarlos; // Kathy se agregará más adelante
  }
}
