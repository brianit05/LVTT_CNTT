/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          DEFAULT: '#050b14', // Very deep dark background
          light: '#0a1526', // Slightly lighter for panels
          border: '#1a2b44', // Dark border
        },
        turf: {
          DEFAULT: '#BEEA4E',
          light: '#d4f285',
          dark: '#92c224',
        },
        flood: {
          DEFAULT: '#4B7A8A',
          dim: '#31525d',
        },
        chalk: '#ffffff',
        whistle: '#FF4165',
      },
      fontFamily: {
        display: ['Oswald', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
