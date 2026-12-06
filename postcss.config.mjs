/**
 * Tailwind v4 via PostCSS. The Turbopack loader in next.config.ts only works
 * under `next dev --turbopack`; this project runs webpack so Stagehand's
 * extension assets resolve, so Tailwind must go through PostCSS instead.
 */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
