import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// SPA: todas las rutas las sirve index.html
			adapter: adapter({ fallback: 'index.html' }),
			// Rutas absolutas: el mismo index.html cacheado tiene que abrir en /g/... sin conexión
			paths: { relative: false }
		})
	],
	test: { include: ['src/**/*.test.ts'] }
});
