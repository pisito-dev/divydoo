/**
 * Copia la base de datos publicada, entera, en `backups/`, y se queda con las últimas.
 *
 * `npm run backup`: ahora mismo.
 * `npm run backup -- --install`: que este Mac lo haga solo cada semana.
 * `npm run backup -- --uninstall`: que deje de hacerlo.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEEP = 8;
const WEEK = 6.5 * 24 * 60 * 60_000; // algo menos, para que no se vaya retrasando
const CLI = 'dexie-cloud@3.0.7';

const project = join(dirname(fileURLToPath(import.meta.url)), '..');
// Aquí y no con --env-file, para que valga también cuando lo lanza el Mac.
process.loadEnvFile(join(project, '.env'));
/** La publicada: la de dexie-cloud.json y la de VITE_DEXIE_CLOUD_URL son las de pruebas. */
const DATABASE = process.env.BACKUP_URL ?? '';
const folder = join(project, 'backups');
const key = join(project, 'dexie-cloud.key');
const job = 'com.divydoo.backup';
const plist = join(homedir(), 'Library/LaunchAgents', `${job}.plist`);

/** De la más vieja a la más nueva: llevan la fecha en el nombre. */
const copies = () => readdirSync(folder).filter((name) => /^divydoo-\d{4}-\d\d-\d\d\.zip$/.test(name)).sort();

function backup() {
	if (!DATABASE) throw new Error('Falta BACKUP_URL en .env');
	// Sin la clave, la herramienta se quedaría esperando un código por email.
	if (!JSON.parse(readFileSync(key, 'utf8'))[DATABASE]) throw new Error(`dexie-cloud.key no tiene la clave de ${DATABASE}`);
	// La herramienta solo mira la base de datos de dexie-cloud.json: se le da otra carpeta con el suyo.
	const work = mkdtempSync(join(tmpdir(), 'divydoo-'));
	try {
		writeFileSync(join(work, 'dexie-cloud.json'), JSON.stringify({ dbUrl: DATABASE }));
		symlinkSync(key, join(work, 'dexie-cloud.key'));
		execFileSync('npx', ['--yes', CLI, 'export', 'copy.zip'], { cwd: work, stdio: ['ignore', 'inherit', 'inherit'], timeout: 10 * 60_000 });
		const copy = join(work, 'copy.zip');
		if (statSync(copy).size < 500) throw new Error('La copia ha salido vacía');
		const name = `divydoo-${new Date().toLocaleDateString('sv')}.zip`;
		copyFileSync(copy, join(folder, name));
		chmodSync(join(folder, name), 0o600);
		console.log(`Copia de ${DATABASE} en backups/${name}`);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
	for (const old of copies().slice(0, -KEEP)) rmSync(join(folder, old));
}

/** Mira cada día si toca: así, si el Mac estaba apagado, no hay que esperar otra semana. */
function weekly() {
	const last = copies().at(-1);
	if (last && Date.now() - statSync(join(folder, last)).mtimeMs < WEEK) return;
	try {
		backup();
	} catch (cause) {
		execFileSync('osascript', ['-e', 'display notification "Mira backups/backup.log" with title "No se ha podido copiar Divydoo"']);
		throw cause;
	}
}

function uninstall() {
	try {
		execFileSync('launchctl', ['unload', plist], { stdio: 'ignore' });
	} catch {
		// No estaba puesta.
	}
	rmSync(plist, { force: true });
}

function install() {
	uninstall();
	const log = join(folder, 'backup.log');
	/** @param {string[]} items */
	const strings = (...items) => items.map((item) => `<string>${item}</string>`).join('');
	mkdirSync(dirname(plist), { recursive: true });
	writeFileSync(
		plist,
		`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key>${strings(job)}
<key>ProgramArguments</key><array>${strings(process.execPath, fileURLToPath(import.meta.url), '--weekly')}</array>
<key>EnvironmentVariables</key><dict><key>PATH</key>${strings(`${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`)}</dict>
<key>RunAtLoad</key><true/>
<key>StartCalendarInterval</key><dict><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
<key>StandardOutPath</key>${strings(log)}
<key>StandardErrorPath</key>${strings(log)}
</dict></plist>
`
	);
	execFileSync('launchctl', ['load', plist], { stdio: 'inherit' });
	console.log('Listo: este Mac hará una copia cada semana.');
}

mkdirSync(folder, { recursive: true });
const actions = { '--install': () => (backup(), install()), '--uninstall': uninstall, '--weekly': weekly };
const option = process.argv[2];
if (option && !(option in actions)) throw new Error(`No existe ${option}`);
(option ? actions[/** @type {keyof typeof actions} */ (option)] : backup)();
