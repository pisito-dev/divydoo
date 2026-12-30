/**
 * Los textos de los avisos. Aquí y no en messages/ porque los escribe el servidor, en el idioma de cada
 * dispositivo. El importe llega vacío si no se quiere enseñar.
 */

/**
 * @typedef {{
 *   locale: string, untitled: string,
 *   group: (name: string) => string,
 *   paid: (name: string, title: string, total: string) => string,
 *   youPaid: (author: string, title: string, amount: string) => string,
 *   repeated: (title: string, total: string) => string,
 *   share: (amount: string) => string,
 *   paidYou: (name: string, amount: string) => string,
 *   yourPayment: (author: string, amount: string) => string,
 *   many: (count: number) => string
 * }} Texts
 */

/** @type {Record<string, Texts>} */
const texts = {
	es: {
		locale: 'es-ES',
		untitled: 'un gasto',
		group: (name) => (/^grupo\b/i.test(name) ? name : `Grupo ${name}`),
		paid: (name, title, amount) => `${name} ha pagado ${title}${amount && `: ${amount}`}`,
		youPaid: (author, title, amount) => `${author} ha apuntado que pagaste ${title}${amount && `: ${amount}`}`,
		repeated: (title, amount) => `Ya está apuntado ${title}${amount && `: ${amount}`}`,
		share: (amount) => `Tu parte: ${amount}`,
		paidYou: (name, amount) => `${name} te ha pagado${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} ha apuntado tu pago${amount && ` de ${amount}`}`,
		many: (count) => `${count} movimientos nuevos`
	},
	en: {
		locale: 'en-GB',
		untitled: 'an expense',
		group: (name) => (/\bgroup\b/i.test(name) ? name : `Group: ${name}`),
		paid: (name, title, amount) => `${name} paid for ${title}${amount && `: ${amount}`}`,
		youPaid: (author, title, amount) => `${author} added that you paid for ${title}${amount && `: ${amount}`}`,
		repeated: (title, amount) => `${title} has been added${amount && `: ${amount}`}`,
		share: (amount) => `Your share: ${amount}`,
		paidYou: (name, amount) => `${name} paid you${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} added your payment${amount && ` of ${amount}`}`,
		many: (count) => `${count} new entries`
	},
	ca: {
		locale: 'ca-ES',
		untitled: 'una despesa',
		group: (name) => (/^grup\b/i.test(name) ? name : `Grup ${name}`),
		paid: (name, title, amount) => `${name} ha pagat ${title}${amount && `: ${amount}`}`,
		youPaid: (author, title, amount) => `${author} ha apuntat que vas pagar ${title}${amount && `: ${amount}`}`,
		repeated: (title, amount) => `Ja està apuntat ${title}${amount && `: ${amount}`}`,
		share: (amount) => `La teva part: ${amount}`,
		paidYou: (name, amount) => `${name} t'ha pagat${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} ha apuntat el teu pagament${amount && ` de ${amount}`}`,
		many: (count) => `${count} moviments nous`
	}
};

/** Sin saber el idioma, inglés. @param {unknown} language */
export const textsIn = (language) => (typeof language === 'string' && Object.hasOwn(texts, language) ? texts[language] : texts.en);
