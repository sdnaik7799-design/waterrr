/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040B18',
          900: '#071326',
          800: '#0C1E3A',
          700: '#132C52',
          600: '#1B3D6E',
          500: '#255294',
        },
        aqua: {
          50: '#ECFEFF',
          100: '#CFFAFE',
          200: '#A5F3FC',
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#06B6D4',
          600: '#0891B2',
          700: '#0E7490',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(7, 19, 38, 0.06), 0 1px 2px -1px rgba(7, 19, 38, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(7, 19, 38, 0.08), 0 4px 10px -6px rgba(7, 19, 38, 0.04)',
        'panel-navy': '0 12px 32px -8px rgba(4, 11, 24, 0.45)',
      },
    },
  },
  plugins: [],
};
