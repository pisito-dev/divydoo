import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Sin la URL se publicaría en modo local, y cada cual apuntaría gastos que nadie más ve.
if (process.env.VERCEL && !process.env.VITE_DEXIE_CLOUD_URL) {
	throw new Error('Falta VITE_DEXIE_CLOUD_URL en las variables de entorno de Vercel');
}

/** En Vercel, api/ corre aparte. Esto hace lo mismo con `npm run dev`. */
const localApi = (env: Record<string, string>): Plugin => ({
	name: 'local-api',
	configureServer(server) {
		// Aquí no hay tarea de cada hora: los cambios de moneda se piden al arrancar.
		// Los tests también pasan por aquí, y no deben gastar consultas.
		if (!process.env.VITEST) void server.ssrLoadModule('/scripts/rates.js').then(({ refresh }) => refresh(env)).then(console.log, (cause) => console.warn(`Cambios de moneda: ${cause.message}`));
		for (const name of ['invite', 'account'])
			server.middlewares.use(`/api/${name}`, async (req, res) => {
				const chunks: Uint8Array[] = [];
				for await (const chunk of req) chunks.push(chunk as Uint8Array);
				const { respond } = await server.ssrLoadModule(`/api/${name}.js`);
				const headers = { authorization: req.headers.authorization ?? '', origin: req.headers.origin ?? '' };
				const body = new Blob(chunks as BlobPart[]);
				const request = new Request(`http://localhost/api/${name}`, { method: 'POST', headers, body });
				const response: Response = await respond(request, env);
				res.writeHead(response.status, { 'Content-Type': 'application/json' }).end(await response.text());
			});
	}
});

export default defineConfig(({ mode }) => {
	const env = { ...loadEnv(mode, '.', ''), ...process.env } as Record<string, string>;
	// La clave se queda en el servidor. A la app solo le llega si existe, para enseñar el enlace.
	const inviteLink = Boolean(env.DEXIE_CLOUD_CLIENT_ID && env.DEXIE_CLOUD_CLIENT_SECRET);
	return {
		define: {
			__INVITE_LINK__: JSON.stringify(inviteLink),
			// En local no hay tarea programada, pero se puede lanzar con `npm run repeat`.
			__REPEATS__: JSON.stringify(inviteLink && Boolean(env.CRON_SECRET || !env.VERCEL))
		},
		plugins: [
			localApi(env),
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
	};
});
