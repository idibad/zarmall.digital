/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        linen: '#dedcd6',
        'linen-soft': '#f6f4f0',
        'linen-card': '#efede7',
        ink: '#2e2e2e',
        'ink-muted': '#62605b',
        forest: '#345837',
        botanical: '#3a8241',
        emerald: '#40ad4b',
      },
      fontFamily: {
        editorial: ['"Cormorant Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
