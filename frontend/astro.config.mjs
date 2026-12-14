import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://hasanofmars.github.io',
  trailingSlash: 'always',
  compressHTML: true,
  integrations: [sitemap()],
});
