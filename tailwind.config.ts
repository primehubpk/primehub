import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/grounds.ts'],
  theme: {
    extend: {
      colors: {
        night: { DEFAULT: '#12302E', deep: '#0B201F', soft: '#1F4845' },
        mor: { DEFAULT: '#0B6B66', dark: '#084F4B', wash: '#E5F2EF' },
        gulabi: { DEFAULT: '#CF3458', dark: '#A82443', wash: '#FDECEC' },
        genda: '#F2B14C',
        ink: '#1C1816',
        muted: '#6A5F5B',
        line: '#EFE1DC',
        page: '#FFFCFB',
        blush: '#FDF0EC',
      },
      fontFamily: {
        sans: ['Figtree Variable', 'system-ui', 'sans-serif'],
        display: ['Instrument Serif', 'Georgia', 'serif'],
        urdu: ['var(--font-urdu)', 'serif'],
      },
      maxWidth: { store: '1280px' },
    },
  },
} satisfies Config;
