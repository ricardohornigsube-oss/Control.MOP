import {defineConfig} from 'vite';

export default defineConfig({
  base: process.env.VITE_GITHUB_PREVIEW === 'true' ? '/Control.MOP/' : '/modular/',
  esbuild: {jsx: 'automatic'}
});
