/** Los textos de los avisos. Aquí y no en messages/ porque los escribe el servidor, en el idioma de cada dispositivo. */

/** @typedef {{ locale: string, expense: (name: string, title: string) => string, repeated: (title: string) => string, untitled: string, share: (amount: string) => string, paidByYou: string, paidYou: (name: string) => string, youPaid: (name: string) => string, many: (count: number) => string }} Texts */

/** @type {Record<string, Texts>} */
const texts = {
	es: {
		locale: 'es-ES',
		expense: (name, title) => `${name} ha apuntado ${title}.`,
		repeated: (title) => `Se ha apuntado ${title}.`,
		untitled: 'un gasto',
		share: (amount) => `Tu parte: ${amount}`,
		paidByYou: 'Consta que lo pagaste tú.',
		paidYou: (name) => `${name} te ha pagado.`,
		youPaid: (name) => `${name} ha apuntado que le has pagado.`,
		many: (count) => `Hay ${count} movimientos nuevos.`
	},
	en: {
		locale: 'en-GB',
		expense: (name, title) => `${name} added ${title}.`,
		repeated: (title) => `${title} has been added.`,
		untitled: 'an expense',
		share: (amount) => `Your share: ${amount}`,
		paidByYou: 'It says you paid.',
		paidYou: (name) => `${name} paid you.`,
		youPaid: (name) => `${name} says you paid them.`,
		many: (count) => `There are ${count} new entries.`
	},
	ca: {
		locale: 'ca-ES',
		expense: (name, title) => `${name} ha apuntat ${title}.`,
		repeated: (title) => `S'ha apuntat ${title}.`,
		untitled: 'una despesa',
		share: (amount) => `La teva part: ${amount}`,
		paidByYou: 'Consta que ho vas pagar tu.',
		paidYou: (name) => `${name} t'ha pagat.`,
		youPaid: (name) => `${name} ha apuntat que li has pagat.`,
		many: (count) => `Hi ha ${count} moviments nous.`
	}
};

/** Sin saber el idioma, inglés. @param {unknown} language */
export const textsIn = (language) => (typeof language === 'string' && Object.hasOwn(texts, language) ? texts[language] : texts.en);
