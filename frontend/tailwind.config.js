/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        // One blue family drives the whole product.
        brand: {
          50: '#EEF4FF', 100: '#DCE8FF', 200: '#BDD3FF', 300: '#90B2FF', 400: '#5C89FA',
          500: '#3869F2', 600: '#2250E0', 700: '#1C40BC', 800: '#1B3795', 900: '#1A2F73',
        },
        ink: { 700: '#1B2760', 800: '#111B4D', 900: '#0A1238', 950: '#060B26' },
        canvas: '#F3F6FD',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(17,27,77,.05), 0 6px 20px -8px rgba(17,27,77,.12)',
        lift: '0 18px 40px -18px rgba(28,64,188,.35)',
        glass: 'inset 0 1px 0 rgba(255,255,255,.25), 0 20px 40px -20px rgba(6,11,38,.5)',
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { rise: 'rise .35s cubic-bezier(.2,.7,.3,1) both' },
    },
  },
  plugins: [],
};
