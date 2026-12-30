import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-static';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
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
		for (const name of ['invite', 'account', 'notify'])
			server.middlewares.use(`/api/${name}`, async (req, res) => {
				const chunks: Uint8Array[] = [];
				for await (const chunk of req) chunks.push(chunk as Uint8Array);
				const { respond } = await server.ssrLoadModule(`/api/${name}.js`);
				const headers = { authorization: req.headers.authorization ?? '', origin: req.headers.origin ?? '', 'x-dexiecloud-token': String(req.headers['x-dexiecloud-token'] ?? '') };
				const body = new Blob(chunks as BlobPart[]);
				const request = new Request(`http://localhost/api/${name}`, { method: 'POST', headers, body });
				const response: Response = await respond(request, env);
				res.writeHead(response.status, { 'Content-Type': 'application/json' }).end(await response.text());
			});
	}
});

/** Las huellas de los scripts escritos en app.html: SvelteKit solo pone las de los suyos. */
const inlineScripts = () =>
	[...readFileSync('src/app.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
		([, code]) => `sha256-${createHash('sha256').update(code).digest('base64')}` as const
	);

/**
 * De dónde puede cargar cosas la app y con quién puede hablar: con Dexie Cloud, Gravatar y
 * nuestro contador de visitas, y nadie más. Va dentro de index.html; lo que solo vale como cabecera está en vercel.json.
 */
const contentPolicy = (databaseUrl?: string, visitsUrl?: string) => {
	const database = databaseUrl ? [new URL(databaseUrl).origin, new URL(databaseUrl).origin.replace('https:', 'wss:')] : [];
	const visits = visitsUrl ? [new URL(visitsUrl).origin] : [];
	return {
		mode: 'hash' as const,
		directives: {
			'default-src': ['self' as const],
			'script-src': ['self' as const, ...inlineScripts()],
			'style-src': ['self' as const, 'unsafe-inline' as const], // los style="" de los colores
			'img-src': ['self' as const, 'data:' as const, 'https://gravatar.com' as const, 'https://*.gravatar.com' as const],
			'connect-src': ['self' as const, ...([...database, ...visits] as `https://${string}.${string}`[])],
			'object-src': ['none' as const],
			'base-uri': ['self' as const],
			'form-action': ['self' as const]
		}
	};
};

export default defineConfig(({ mode }) => {
	const env = { ...loadEnv(mode, '.', ''), ...process.env } as Record<string, string>;
	// La clave se queda en el servidor. A la app solo le llega si existe, para enseñar el enlace.
	const inviteLink = Boolean(env.DEXIE_CLOUD_CLIENT_ID && env.DEXIE_CLOUD_CLIENT_SECRET);
	return {
		define: {
			// El commit publicado, para saber de qué versión es un fallo.
			__RELEASE__: JSON.stringify(env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? ''),
			__INVITE_LINK__: JSON.stringify(inviteLink),
			// En local no hay tarea programada, pero se puede lanzar con `npm run repeat`.
			__REPEATS__: JSON.stringify(inviteLink && Boolean(env.CRON_SECRET || !env.VERCEL))
		},
		plugins: [
			localApi(env),
			// Los textos de messages/, como funciones. El idioma elegido se guarda en el dispositivo y, si no, el del sistema.
			paraglideVitePlugin({ project: './project.inlang', outdir: './src/lib/paraglide', strategy: ['localStorage', 'preferredLanguage', 'baseLocale'] }),
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// SPA: todas las rutas las sirve index.html
				csp: contentPolicy(env.VITE_DEXIE_CLOUD_URL, env.VITE_UMAMI_URL),
				adapter: adapter({ fallback: 'index.html' }),
				// Rutas absolutas: el mismo index.html cacheado tiene que abrir en /g/... sin conexión
				paths: { relative: false }
			})
		],
		test: {
			include: ['src/**/*.test.ts'],
			setupFiles: ['src/test-setup.ts'],
			// Los tests van sin servidor, aunque haya una URL en .env
			env: { VITE_DEXIE_CLOUD_URL: '' }
		}
	};
});
