/**
 * Copies the published database, all of it, into `backups/`, and keeps the latest ones.
 *
 * `npm run backup`: right now.
 * `npm run backup -- --install`: have this Mac do it by itself every week.
 * `npm run backup -- --uninstall`: stop doing it.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEEP = 8;
const WEEK = 6.5 * 24 * 60 * 60_000; // slightly less, so that it doesn't drift later and later
const CLI = 'dexie-cloud@3.0.7';

const project = join(dirname(fileURLToPath(import.meta.url)), '..');
// Here and not with --env-file, so that it also works when the Mac launches it.
process.loadEnvFile(join(project, '.env'));
/** The published one: those in dexie-cloud.json and VITE_DEXIE_CLOUD_URL are for testing. */
const DATABASE = process.env.BACKUP_URL ?? '';
const folder = join(project, 'backups');
const key = join(project, 'dexie-cloud.key');
const job = 'com.divydoo.backup';
const plist = join(homedir(), 'Library/LaunchAgents', `${job}.plist`);

/** From oldest to newest: the date is in the name. */
const copies = () => readdirSync(folder).filter((name) => /^divydoo-\d{4}-\d\d-\d\d\.zip$/.test(name)).sort();

function backup() {
	if (!DATABASE) throw new Error('BACKUP_URL missing in .env');
	// Without the key, the tool would sit waiting for an emailed code.
	if (!JSON.parse(readFileSync(key, 'utf8'))[DATABASE]) throw new Error(`dexie-cloud.key doesn't have the key for ${DATABASE}`);
	// The tool only looks at the database in dexie-cloud.json: it's given another folder with its own.
	const work = mkdtempSync(join(tmpdir(), 'divydoo-'));
	try {
		writeFileSync(join(work, 'dexie-cloud.json'), JSON.stringify({ dbUrl: DATABASE }));
		symlinkSync(key, join(work, 'dexie-cloud.key'));
		execFileSync('npx', ['--yes', CLI, 'export', 'copy.zip'], { cwd: work, stdio: ['ignore', 'inherit', 'inherit'], timeout: 10 * 60_000 });
		const copy = join(work, 'copy.zip');
		if (statSync(copy).size < 500) throw new Error('The copy came out empty');
		const name = `divydoo-${new Date().toLocaleDateString('sv')}.zip`;
		copyFileSync(copy, join(folder, name));
		chmodSync(join(folder, name), 0o600);
		console.log(`Copy of ${DATABASE} in backups/${name}`);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
	for (const old of copies().slice(0, -KEEP)) rmSync(join(folder, old));
}

/** Checks every day whether it's due: that way, if the Mac was off, there's no waiting another week. */
function weekly() {
	const last = copies().at(-1);
	if (last && Date.now() - statSync(join(folder, last)).mtimeMs < WEEK) return;
	try {
		backup();
	} catch (cause) {
		execFileSync('osascript', ['-e', 'display notification "Check backups/backup.log" with title "Could not back up Divydoo"']);
		throw cause;
	}
}

function uninstall() {
	try {
		execFileSync('launchctl', ['unload', plist], { stdio: 'ignore' });
	} catch {
		// It wasn't set.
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
	console.log('Done: this Mac will make a copy every week.');
}

mkdirSync(folder, { recursive: true });
const actions = { '--install': () => (backup(), install()), '--uninstall': uninstall, '--weekly': weekly };
const option = process.argv[2];
if (option && !(option in actions)) throw new Error(`No such option: ${option}`);
(option ? actions[/** @type {keyof typeof actions} */ (option)] : backup)();
