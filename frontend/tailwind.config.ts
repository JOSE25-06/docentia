import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

const config: Config = {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        skeleton: 'var(--skeleton)',
        input: 'var(--input)',
        'btn-border': 'var(--btn-border)',
        hm: {
          bg: '#111111',
          bg2: '#1a1a1a',
          bg3: '#222222',
          bg4: '#2a2a2a',
          border: '#2a2a2a',
          border2: '#333333',
          gold: '#c9a84c',
          'gold-d': 'rgba(201,168,76,0.10)',
          'gold-m': 'rgba(201,168,76,0.25)',
          white: '#ffffff',
          w60: 'rgba(255,255,255,0.60)',
          w30: 'rgba(255,255,255,0.30)',
          w10: 'rgba(255,255,255,0.07)',
          green: '#34d17a',
        },
      },
      fontFamily: {
        sans: ['Montserrat', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        '2xl': '16px',
        xl: '14px',
        lg: '12px',
        md: '10px',
        sm: '8px',
        xs: '4px',
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        '2xs': '0 1px 1px 0 rgb(0 0 0 / 0.04)',
        'xs': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'input': '0px 2px 3px -1px rgba(0, 0, 0, 0.1), 0px 1px 0px 0px rgba(25, 28, 33, 0.02), 0px 0px 0px 1px rgba(25, 28, 33, 0.08)',
        'gold': '0 0 0 3px rgba(201,168,76,0.08)',
        'gold-glow': '0 0 25px rgba(201,168,76,0.15)',
        'card-hover': '0 20px 52px rgba(0,0,0,0.55)',
        'elevated': '0 8px 30px -6px rgba(7,23,57,0.12), 0 2px 8px -2px rgba(7,23,57,0.06)',
        'elevated-lg': '0 16px 48px -8px rgba(7,23,57,0.14), 0 4px 12px -4px rgba(7,23,57,0.08)',
        'glow-blue': '0 0 20px rgba(29,78,216,0.20), 0 0 6px rgba(29,78,216,0.12)',
        'inner-glow': 'inset 0 1px 2px rgba(255,255,255,0.80)',
        'card-premium': '0 4px 24px -4px rgba(7,23,57,0.08), 0 0 0 1px rgba(226,232,240,0.80)',
      },
      animation: {
        'shimmer': 'shimmer 2s infinite',
        'pulse-dot': 'pulse-dot 2s infinite',
        'gold-pulse': 'gold-pulse 3s infinite ease-in-out',
        'fadeUp': 'fadeUp 0.5s ease-out both',
        'ripple': 'ripple var(--duration,2s) ease calc(var(--i, 0)*.2s) infinite',
        'orbit': 'orbit calc(var(--duration)*1s) linear infinite',
        'float': 'float 4s ease-in-out infinite',
        'gradient-shift': 'gradient-shift 6s ease infinite',
        'slide-up': 'slide-up 0.4s ease-out both',
        'scale-in': 'scale-in 0.3s ease-out both',
        'glow-ring': 'glow-ring 2.5s ease-in-out infinite',
        'shine': 'shine 3s ease-in-out infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.5', transform: 'scale(0.8)' },
        },
        'gold-pulse': {
          '0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.03)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        ripple: {
          '0%, 100%': { transform: 'translate(-50%, -50%) scale(1)' },
          '50%': { transform: 'translate(-50%, -50%) scale(0.9)' },
        },
        orbit: {
          '0%': {
            transform: 'rotate(0deg) translateY(calc(var(--radius) * 1px)) rotate(0deg)',
          },
          '100%': {
            transform: 'rotate(360deg) translateY(calc(var(--radius) * 1px)) rotate(-360deg)',
          },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'gradient-shift': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'glow-ring': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(29,78,216,0)' },
          '50%': { boxShadow: '0 0 0 6px rgba(29,78,216,0.12)' },
        },
        shine: {
          '0%': { left: '-100%' },
          '50%, 100%': { left: '100%' },
        },
      },
    },
  },
  plugins: [animate],
}

export default config
