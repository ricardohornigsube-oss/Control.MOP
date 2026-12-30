import {defineConfig} from 'vite';

export default defineConfig({
  base: process.env.AMPLIFY_BACKEND_URL ? '/' : (process.env.VITE_GITHUB_PREVIEW === 'true' ? '/Control.MOP/' : '/modular/'),
  esbuild: {jsx: 'automatic'}
});
