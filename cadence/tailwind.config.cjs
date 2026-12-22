/** @type {import('tailwindcss').Config} */
// Einzige Quelle für Farben und Schriftgrößen: src/design/tokens.json (12 Farben, 6 Größen).
const { farben, groessen } = require('./src/design/tokens.json');

module.exports = {
  content: ['./App.jsx', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: farben,
      fontSize: Object.fromEntries(Object.entries(groessen).map(([k, px]) => [k, `${px}px`])),
    },
  },
  plugins: [],
};
