import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Tests go through Vite, which forgives things that bring the function down when it starts on Vercel. */
it('Node carga las funciones del servidor tal cual', () => {
	const files = readdirSync('api').filter((file) => /^[^_].*\.js$/.test(file));
	const script = `for (const file of ${JSON.stringify(files)}) { const { GET, POST } = await import(process.cwd() + '/api/' + file); if (!GET && !POST) throw new Error(file); console.log(file); }`;
	expect(execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }).trim().split('\n')).toEqual(files);
});
