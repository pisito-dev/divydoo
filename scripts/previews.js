/**
 * The card a chat shows when an invitation link is pasted, in the language of whoever invites. Chats don't run the
 * app: they only read the HTML. It's the same index.html with other texts, and vercel.json says which one applies.
 * It can't say which group it is: the code goes after the hash, and that never reaches a server.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const texts = {
	en: ['You’re invited to share expenses', 'Open the link, choose your name and see the group’s accounts on Divydoo.'],
	es: ['Te invitan a compartir gastos', 'Abre el enlace, elige tu nombre y mira las cuentas del grupo en Divydoo.'],
	ca: ['Et conviden a compartir despeses', 'Obre l’enllaç, tria el teu nom i mira els comptes del grup a Divydoo.']
};
const page = readFileSync('build/index.html', 'utf8');

for (const [language, [title, text]] of Object.entries(texts)) {
	const changes = [
		[/(<meta property="og:title" content=")[^"]*/, `$1${title}`],
		[/(<meta (?:property="og:description"|name="description") content=")[^"]*/g, `$1${text}`],
		// Shared by chat: keep it out of search engines.
		[/(?=<meta name="description")/, '<meta name="robots" content="noindex" />']
	];
	writeFileSync(
		`build/join.${language}.html`,
		changes.reduce((html, [from, to]) => {
			if (html.search(from) < 0) throw new Error(`previews: ${from} missing in index.html`);
			return html.replace(from, String(to));
		}, page)
	);
}
