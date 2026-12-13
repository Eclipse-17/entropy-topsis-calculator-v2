/** Konfigurasi Tailwind disalin apa adanya dari desain Stitch (design system "Entropy-TOPSIS Quantum Analytics"). */
import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
  extend: {
    colors: {
      electric: "#2563EB",
      "cyan-accent": "#06B6D4",
      "violet-accent": "#9D76F8",
      benefit: "#10B981",
      cost: "#FB7185",
      warning: "#F59E0B",
      "light-primary": "#0A1128",
      "light-on-primary": "#FFFFFF",
      "light-primary-container": "#DCE1FF",
      "light-on-primary-container": "#141A32",
      "light-secondary": "#0051D5",
      "light-on-secondary": "#FFFFFF",
      "light-secondary-container": "#DBE1FF",
      "light-on-secondary-container": "#00174B",
      "light-tertiary": "#00687A",
      "light-on-tertiary": "#FFFFFF",
      "light-tertiary-container": "#ACEDFF",
      "light-on-tertiary-container": "#001F26",
      "light-error": "#BA1A1A",
      "light-on-error": "#FFFFFF",
      "light-error-container": "#FFDAD6",
      "light-on-error-container": "#93000A",
      "light-background": "#F4F6FB",
      "light-on-background": "#0F172A",
      "light-surface": "#F8FAFC",
      "light-surface-dim": "#E2E8F0",
      "light-surface-bright": "#FFFFFF",
      "light-surface-container-lowest": "#FFFFFF",
      "light-surface-container-low": "#F1F5F9",
      "light-surface-container": "#E8EEF7",
      "light-surface-container-high": "#DCE4F0",
      "light-surface-container-highest": "#CFD9E8",
      "light-on-surface": "#0F172A",
      "light-surface-variant": "#E2E8F0",
      "light-on-surface-variant": "#475569",
      "light-outline": "#64748B",
      "light-outline-variant": "#CBD5E1",
      "light-inverse-surface": "#0F172A",
      "light-inverse-on-surface": "#F8FAFC",
      "light-inverse-primary": "#BFC5E4",
      "light-shadow": "#0A1128",
      "light-scrim": "#000000",
      "dark-primary": "#BFC5E4",
      "dark-on-primary": "#141A32",
      "dark-primary-container": "#141A32",
      "dark-on-primary-container": "#DCE1FF",
      "dark-secondary": "#618BFF",
      "dark-on-secondary": "#00174B",
      "dark-secondary-container": "#003EA8",
      "dark-on-secondary-container": "#DBE1FF",
      "dark-tertiary": "#4CD7F6",
      "dark-on-tertiary": "#001F26",
      "dark-tertiary-container": "#003640",
      "dark-on-tertiary-container": "#ACEDFF",
      "dark-error": "#FFB4AB",
      "dark-on-error": "#690005",
      "dark-error-container": "#93000A",
      "dark-on-error-container": "#FFDAD6",
      "dark-background": "#070B19",
      "dark-on-background": "#F1F5F9",
      "dark-surface": "#0A1128",
      "dark-surface-dim": "#060914",
      "dark-surface-bright": "#1E294B",
      "dark-surface-container-lowest": "#080D1F",
      "dark-surface-container-low": "#0F1733",
      "dark-surface-container": "#141E40",
      "dark-surface-container-high": "#1B264F",
      "dark-surface-container-highest": "#243161",
      "dark-on-surface": "#F1F5F9",
      "dark-surface-variant": "#1E294B",
      "dark-on-surface-variant": "#94A3B8",
      "dark-outline": "#64748B",
      "dark-outline-variant": "#26335D",
      "dark-inverse-surface": "#F1F5F9",
      "dark-inverse-on-surface": "#0F172A",
      "dark-inverse-primary": "#2563EB",
      "dark-shadow": "#000000",
      "dark-scrim": "#000000"
    },
    borderRadius: {
      sm: "6px",
      DEFAULT: "10px",
      md: "14px",
      lg: "18px",
      xl: "24px",
      full: "9999px"
    },
    spacing: {
      "gutter-xs": "4px",
      "gutter-sm": "8px",
      "gutter-md": "16px",
      "gutter-lg": "24px",
      "gutter-xl": "32px",
      section: "40px",
      "page-margin": "24px"
    },
    fontFamily: {
      display: [
        "\"Space Grotesk\"",
        "sans-serif"
      ],
      headline: [
        "\"Space Grotesk\"",
        "sans-serif"
      ],
      title: [
        "\"Space Grotesk\"",
        "sans-serif"
      ],
      body: [
        "\"Ubuntu\"",
        "sans-serif"
      ],
      label: [
        "\"Ubuntu\"",
        "sans-serif"
      ],
      mono: [
        "\"Space Mono\"",
        "monospace"
      ]
    },
    fontSize: {
      "display-lg": [
        "48px",
        {
          lineHeight: "56px",
          letterSpacing: "-1px",
          fontWeight: "700"
        }
      ],
      "display-lg-mobile": [
        "32px",
        {
          lineHeight: "38px",
          letterSpacing: "-0.5px",
          fontWeight: "700"
        }
      ],
      "headline-lg": [
        "32px",
        {
          lineHeight: "40px",
          letterSpacing: "-0.5px",
          fontWeight: "700"
        }
      ],
      "headline-md": [
        "24px",
        {
          lineHeight: "32px",
          letterSpacing: "-0.25px",
          fontWeight: "600"
        }
      ],
      "title-lg": [
        "20px",
        {
          lineHeight: "28px",
          letterSpacing: "0px",
          fontWeight: "600"
        }
      ],
      "title-md": [
        "16px",
        {
          lineHeight: "24px",
          letterSpacing: "0px",
          fontWeight: "500"
        }
      ],
      "body-lg": [
        "16px",
        {
          lineHeight: "24px",
          letterSpacing: "0px",
          fontWeight: "400"
        }
      ],
      "body-md": [
        "14px",
        {
          lineHeight: "20px",
          letterSpacing: "0px",
          fontWeight: "400"
        }
      ],
      "body-sm": [
        "12px",
        {
          lineHeight: "16px",
          letterSpacing: "0.1px",
          fontWeight: "400"
        }
      ],
      "label-lg": [
        "14px",
        {
          lineHeight: "20px",
          letterSpacing: "0.1px",
          fontWeight: "500"
        }
      ],
      "label-md": [
        "12px",
        {
          lineHeight: "16px",
          letterSpacing: "0.25px",
          fontWeight: "500"
        }
      ],
      "label-sm": [
        "11px",
        {
          lineHeight: "16px",
          letterSpacing: "0.4px",
          fontWeight: "500"
        }
      ],
      "mono-md": [
        "14px",
        {
          lineHeight: "20px",
          letterSpacing: "0px",
          fontWeight: "400"
        }
      ]
    },
    transitionDuration: {
      "state-change": "150ms",
      "card-tilt": "280ms",
      "surface-enter": "350ms",
      "ambient-float": "6000ms"
    },
    transitionDelay: {
      "state-change": "0ms",
      "card-tilt": "0ms",
      "surface-enter": "0ms",
      "ambient-float": "0ms"
    },
    transitionTimingFunction: {
      "state-change": "cubic-bezier(0.2, 0, 0, 1)",
      "card-tilt": "cubic-bezier(0.22, 1, 0.36, 1)",
      "surface-enter": "cubic-bezier(0.16, 1, 0.3, 1)",
      "ambient-float": "ease-in-out"
    }
  }
},
  plugins: [forms, containerQueries],
};
