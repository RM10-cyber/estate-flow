/** Design tokens from the real-estate-template (components/site/site.css, Footer.tsx, app/fonts.ts). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#111111', // dark page background / light page text (site-dark bg)
        paper: '#f0efeb', // light page background (site-light bg)
        mute: { DEFAULT: '#5a5a5a', light: '#d6d5d2' }, // inactive text on dark / borders + inactive on light
        hint: '#b5b4b1', // input placeholder grey
        line: { DEFAULT: 'rgba(255,255,255,0.14)', light: '#d6d5d2' }, // thin borders
        surface: '#1a1a1a', // raised dark card
        danger: 'rgb(220, 50, 50)',
        warn: 'rgb(255, 185, 0)',
        ok: 'rgb(70, 180, 80)',
      },
      fontFamily: {
        sans: ['Inter', 'Helvetica', 'Arial', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        display: ['"Inter Tight Variable"', 'Inter', 'sans-serif'],
      },
      fontSize: {
        micro: ['10px', { lineHeight: '1' }], // "Scroll down", back link, chip text
        title: ['70px', { lineHeight: '1', letterSpacing: '0.01em' }], // page titles (contact: 70px / 32px)
        'title-sm': ['32px', { lineHeight: '1', letterSpacing: '0.01em' }],
      },
      borderRadius: {
        pill: '50px', // buttons and inputs
        panel: '20px', // menu panel, modals
        photo: '10px',
      },
      spacing: {
        gutter: '20px', // side gutter (px-5)
        nav: '60px',
      },
      transitionTimingFunction: {
        roll: 'cubic-bezier(0.33, 1, 0.68, 1)', // power2.out
      },
      maxWidth: {
        content: '1400px',
      },
    },
  },
  plugins: [],
};
