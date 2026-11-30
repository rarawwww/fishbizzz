/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 900: '#174D3A', 600: '#269B69', 50: '#E8F5ED' },
        surface: '#F7F9F7',
        ink: '#26352D',
      },
      fontFamily: { sans: ['Inter', 'Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(23,77,58,.06), 0 4px 16px rgba(23,77,58,.05)' },
    },
  },
  plugins: [],
};
