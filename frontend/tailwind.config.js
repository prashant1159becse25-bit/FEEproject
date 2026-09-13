/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        smartpay: {
          50: '#f0f4ff',
          100: '#e0ebff',
          200: '#c7dafe',
          300: '#a4bffe',
          400: '#7d9cfd',
          500: '#5374fa',
          600: '#344df4',
          700: '#2638e0',
          800: '#2330b6',
          900: '#222d8f',
          950: '#141857',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
