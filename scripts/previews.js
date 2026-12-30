/**
 * La tarjeta que sale en un chat al pegar un enlace de invitación, en el idioma de quien invita. Los chats no
 * ejecutan la app: solo leen el HTML. Es el mismo index.html con otros textos, y vercel.json dice cuál toca.
 * No puede decir de qué grupo es: el código va detrás de la almohadilla, y eso no llega a ningún servidor.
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
		// Se comparte por chat: que no salga en los buscadores.
		[/(?=<meta name="description")/, '<meta name="robots" content="noindex" />']
	];
	writeFileSync(
		`build/join.${language}.html`,
		changes.reduce((html, [from, to]) => {
			if (html.search(from) < 0) throw new Error(`previews: falta ${from} en index.html`);
			return html.replace(from, String(to));
		}, page)
	);
}
