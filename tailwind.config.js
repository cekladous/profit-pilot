/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#2B2420',
        clay: '#8B5E3C',
        sand: '#F7F3EC',
        line: '#E4DCC9',
      },
      fontFamily: {
        display: ['Fraunces', 'serif'],
        mono: ['"Space Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
