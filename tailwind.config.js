/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: 'rgb(var(--brand) / <alpha-value>)',
        brand2: 'rgb(var(--brand-2) / <alpha-value>)',
        ink: '#0c1f1e',
        paper: '#f2f5f3',
      },
      fontFamily: {
        sans: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        urdu: ['"Noto Nastaliq Urdu"', 'serif'],
      },
      keyframes: {
        floaty: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        spin3d: {
          from: { transform: 'rotateX(-22deg) rotateY(0deg)' },
          to: { transform: 'rotateX(-22deg) rotateY(360deg)' },
        },
      },
      animation: {
        floaty: 'floaty 5s ease-in-out infinite',
        spin3d: 'spin3d 16s linear infinite',
      },
    },
  },
  plugins: [],
};
