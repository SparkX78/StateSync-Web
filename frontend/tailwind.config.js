/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#F46A0B',
          dark: '#D94D00',
          light: '#FFF4ED',
          50: '#FFF7ED',
          100: '#FFEDD5',
          500: '#F46A0B',
          600: '#D94D00',
        },
        bgCream: '#FFFDFC',
        cardBg: '#FFFFFF',
        textMain: '#202020',
        textSub: '#777777',
        borderLight: '#EEEEEE',
        successGreen: '#249B52',
        successLight: '#EBF8F0',
      },
      boxShadow: {
        'clean': '0 2px 12px rgba(0, 0, 0, 0.04)',
        'card': '0 4px 20px rgba(0, 0, 0, 0.06)',
        'hover': '0 8px 30px rgba(0, 0, 0, 0.10)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      }
    },
  },
  plugins: [],
}
