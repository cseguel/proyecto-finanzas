import { trigger, transition, style, animate, query } from '@angular/animations';

// La pantalla saliente se retira de inmediato (si no, ambas ocupan espacio
// a la vez y el contenido salta) y la entrante aparece con un leve ascenso.
export const routeAnimations = trigger('routeAnimations', [
  transition('* <=> *', [
    query(':leave', [style({ display: 'none' })], { optional: true }),
    query(':enter', [
      style({ opacity: 0, transform: 'translateY(8px)' }),
      animate('220ms cubic-bezier(0.22, 1, 0.36, 1)', style({ opacity: 1, transform: 'none' })),
    ], { optional: true }),
  ]),
]);
