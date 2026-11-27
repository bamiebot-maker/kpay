/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'lime-accent': '#B9F046',
        'lime-hover': '#C8F75D',
        'dark-bg': '#090C0B',
        'dark-surface': '#111513',
        'dark-card': '#161C18',
        'dark-card-hover': '#1C231F',
        'dark-border': 'rgba(255, 255, 255, 0.08)',
        // Backwards compatibility tokens
        'deep-water': '#013B2B',
        'aqua-emerald': '#B9F046',
        'neon-mint': '#B9F046',
        'dark-abyss': '#090C0B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      animation: {
        'glow-pulse': 'glowPulse 2s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
}
