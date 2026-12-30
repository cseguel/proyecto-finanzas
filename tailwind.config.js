/** @type {import('tailwindcss').Config} */

// Todos los colores salen de variables CSS definidas en src/styles.scss
// (:root = modo claro, .dark = modo oscuro). Las pantallas no necesitan
// saber en qué tema están: cada paso cambia de valor solo.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

// Neutros. Las plantillas se leen "en oscuro": 900 = lienzo, 800 = tarjeta,
// 700 = relleno, 600 = línea, 500–100 = texto de tenue a fuerte.
const slate = {
  50: v('ink'), 100: v('ink'), 200: v('n-200'), 300: v('n-300'), 400: v('n-400'),
  500: v('n-500'), 600: v('n-600'), 700: v('n-700'), 800: v('n-800'), 900: v('n-900'),
};

// Seis familias con significado; los demás nombres de Tailwind apuntan a ellas.
const families = {
  brand: 'brand', violet: 'brand', indigo: 'brand', purple: 'brand', fuchsia: 'brand',
  green: 'green', emerald: 'green', teal: 'green',
  red: 'red', rose: 'red',
  blue: 'blue', sky: 'blue', cyan: 'blue',
  amber: 'amber', orange: 'amber', yellow: 'amber',
  pink: 'pink',
};
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const each = (role) => Object.fromEntries(
  Object.entries(families).map(([alias, f]) => [
    alias, Object.fromEntries(STEPS.map((s) => [s, v(`${f}-${role(s)}`)])),
  ]),
);

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{html,ts,scss}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Hanken Grotesk"', 'system-ui', 'sans-serif'] },
      colors: {
        ink: v('ink'), canvas: v('n-900'), surface: v('n-800'), fill: v('n-700'), line: v('line'),
        slate,
        ...each((s) => (s <= 200 || s >= 800 ? 'wash' : s === 700 ? 'hover' : 'solid')),
      },
      // Texto de color: siempre el tono legible sobre tarjeta y lienzo.
      textColor: { slate: { ...slate, 600: v('n-600-text') }, ...each(() => 'text') },
      borderColor: {
        slate: { ...slate, 700: v('line'), 600: v('n-600') },
        ...each((s) => (s <= 200 || s >= 700 ? 'wash' : 'solid')),
      },
      divideColor: { slate: { ...slate, 700: v('line') } },
      boxShadow: {
        soft: '0 1px 2px rgb(var(--shadow) / 0.06), 0 8px 24px rgb(var(--shadow) / 0.05)',
      },
    },
  },
  plugins: [],
};
