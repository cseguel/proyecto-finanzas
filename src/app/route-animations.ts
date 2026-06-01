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
    query(':leave', [
      animate('150ms ease-in', style({ opacity: 0 })),
    ], { optional: true }),
    query(':enter', [
      style({ opacity: 0 }),
      animate('200ms ease-out', style({ opacity: 1 })),
    ], { optional: true }),
  ]),
]);
