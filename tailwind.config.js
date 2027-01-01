/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Outfit', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      },
      colors: {
        // High-end brand purple gradients
        brand: {
          50: '#faf9ff',
          100: '#f4f1ff',
          200: '#e9e2ff',
          300: '#d5c4ff',
          400: '#b79aff',
          500: '#8b5cf6', // Violet
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
          950: '#1e0c3f',
        },
        accent: {
          50: '#f0fdf4',
          500: '#10b981', // Emerald
          600: '#059669',
        },
        // Luxurious space dark mode palette
        dark: {
          950: '#080711', // Obsidian space black
          900: '#0f0d22', // Deep navy-indigo
          850: '#16142e',
          800: '#1e1c3c', // Frosted card base
          750: '#27254a',
          700: '#32305c',
        }
      },
      boxShadow: {
        'glass-light': '0 8px 32px 0 rgba(31, 38, 135, 0.04), 0 1px 1px 0 rgba(255, 255, 255, 0.8) inset',
        'glass-dark': '0 8px 32px 0 rgba(0, 0, 0, 0.5), 0 1px 1px 0 rgba(255, 255, 255, 0.05) inset',
        'premium': '0 12px 40px -12px rgba(139, 92, 246, 0.12)',
        'premium-hover': '0 20px 50px -12px rgba(139, 92, 246, 0.2)',
      }
    },
  },
  plugins: [],
}
