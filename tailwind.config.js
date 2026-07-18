/** @type {import('tailwindcss').Config} */
module.exports = {
  // Tarama yolu: hem mevcut hem v2 dosyalarını kapsasın
  content: [
    './App.js',
    './App.v2.js',
    './src/**/*.{js,jsx,ts,tsx}',
    './src_v2/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Premium minimalist palette
        brand: {
          50:  '#f3f1ff',
          100: '#ebe5ff',
          500: '#7c5cff',
          600: '#6a47ec',
          700: '#5634c4',
        },
        ink: {
          50:  '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          400: '#94a3b8',
          500: '#64748b',
          700: '#334155',
          900: '#0f172a',
        },
        surface: {
          light: '#ffffff',
          dark:  '#0f1115',
        },
        elevated: {
          light: '#ffffff',
          dark:  '#1a1d24',
        },
        success: '#10b981',
        warning: '#f59e0b',
        danger:  '#ef4444',
      },
      fontFamily: {
        sans:   ['System'],
        serif:  ['System'],
      },
      borderRadius: {
        'xl2': '20px',
      },
    },
  },
  plugins: [],
};
