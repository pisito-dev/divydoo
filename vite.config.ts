import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// Solo lo que se usa de Node, para no añadir @types/node.
declare const process: { env: Record<string, string | undefined> };

// Sin la URL se publicaría en modo local, y cada cual apuntaría gastos que nadie más ve.
if (process.env.VERCEL && !process.env.VITE_DEXIE_CLOUD_URL) {
	throw new Error('Falta VITE_DEXIE_CLOUD_URL en las variables de entorno de Vercel');
}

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
	test: {
		include: ['src/**/*.test.ts'],
		// Los tests van sin servidor, aunque haya una URL en .env
		env: { VITE_DEXIE_CLOUD_URL: '' }
	}
});
