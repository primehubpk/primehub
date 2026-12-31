import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        plum: { DEFAULT: '#2B0F2E', deep: '#1D0920', soft: '#45214A' },
        rani: { DEFAULT: '#D3145A', dark: '#A90E46', wash: '#FCE9F1' },
        leaf: { DEFAULT: '#0B6B53', wash: '#E3F3EE' },
        gold: '#E0AE4F',
        ink: '#25131F',
        muted: '#6F5B69',
        line: '#E9DDE6',
        page: '#FCF9FB',
      },
      fontFamily: {
        sans: ['Figtree Variable', 'system-ui', 'sans-serif'],
        display: ['Marcellus', 'Georgia', 'serif'],
        urdu: ['var(--font-urdu)', 'serif'],
      },
      maxWidth: { store: '1280px' },
    },
  },
} satisfies Config;
