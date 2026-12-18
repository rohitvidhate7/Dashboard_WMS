/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      screens: {
        xs: '380px',
        '3xl': '1920px'
      },
      colors: {
        navy: {
          bg: '#0B1220',
          sidebar: '#111D2A',
          card: '#172536',
          border: '#22344A'
        },
        brand: {
          blue: '#2563EB',
          cyan: '#06B6D4',
          green: '#22C55E',
          orange: '#F59E0B',
          red: '#EF4444',
          text: '#E2E8F0'
        }
      },
      keyframes: {
        wave: {
          '0%, 100%': { transform: 'translateX(0)' },
          '50%': { transform: 'translateX(-12px)' }
        }
      },
      animation: {
        wave: 'wave 4s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
