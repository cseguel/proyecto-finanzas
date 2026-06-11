import {
  trigger,
  transition,
  style,
  animate,
  query,
  group,
} from '@angular/animations';

export const routeAnimations = trigger('routeAnimations', [
  transition('* <=> *', [
    // Estado inicial del componente entrante
    query(':enter', [
      style({ opacity: 0, transform: 'translateY(20px)' }),
    ], { optional: true }),
    group([
      // Salida: fade out + ligero scale down
      query(':leave', [
        animate('170ms ease-in', style({ opacity: 0, transform: 'scale(0.97)' })),
      ], { optional: true }),
      // Entrada: fade in + slide up con resorte
      query(':enter', [
        animate('320ms 60ms cubic-bezier(0.34, 1.15, 0.64, 1)',
          style({ opacity: 1, transform: 'translateY(0)' })),
      ], { optional: true }),
    ]),
  ]),
]);
