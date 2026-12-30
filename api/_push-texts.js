/**
 * Los textos de los avisos. Aquí y no en messages/ porque los escribe el servidor, en el idioma de cada
 * dispositivo. El importe llega vacío si no se quiere enseñar, y el concepto, si el gasto no lo tiene.
 */

/**
 * @typedef {{
 *   locale: string,
 *   group: (name: string) => string,
 *   paid: (name: string, title: string, total: string) => string,
 *   youPaid: (author: string, title: string, total: string) => string,
 *   repeated: (title: string, total: string) => string,
 *   share: (amount: string) => string,
 *   paidYou: (name: string, amount: string) => string,
 *   yourPayment: (author: string, amount: string) => string,
 *   many: (count: number, kind: 'expenses' | 'payments' | 'both') => string
 * }} Texts
 */

/** «30 € de Cena», «Cena», «un gasto de 30 €» o «un gasto». @param {string} title @param {string} total */
const spent = (title, total) => (title ? [total, title].filter(Boolean).join(' de ') : ['un gasto', total].filter(Boolean).join(' de '));
/** Con «per» no hay que apostrofar. @param {string} title @param {string} total */
const gastat = (title, total) => (title ? [total, title].filter(Boolean).join(' per ') : ['una despesa', total].filter(Boolean).join(' de '));

/** @type {Record<string, Texts>} */
const texts = {
	es: {
		locale: 'es-ES',
		group: (name) => (/^grupo\b/i.test(name) ? name : `Grupo ${name}`),
		paid: (name, title, total) => `${name} ha pagado ${spent(title, total)}`,
		youPaid: (author, title, total) => `${author} ha apuntado que pagaste ${spent(title, total)}`,
		repeated: (title, total) => `Se ha apuntado ${title || 'un gasto'}${total && ` de ${total}`}`,
		share: (amount) => `Tu parte es de ${amount}`,
		paidYou: (name, amount) => `${name} te ha pagado${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} ha apuntado tu pago${amount && ` de ${amount}`}`,
		many: (count, kind) => `${count} ${{ expenses: 'gastos', payments: 'pagos', both: 'gastos y pagos' }[kind]} nuevos`
	},
	en: {
		locale: 'en-GB',
		group: (name) => (/\bgroup\b/i.test(name) ? name : `${name} group`),
		paid: (name, title, total) => `${name} paid ${total && `${total} `}for ${title || 'an expense'}`,
		youPaid: (author, title, total) => `${author} added that you paid ${total && `${total} `}for ${title || 'an expense'}`,
		repeated: (title, total) => `${title || 'An expense'}${total && ` for ${total}`} has been added`,
		share: (amount) => `Your share is ${amount}`,
		paidYou: (name, amount) => `${name} paid you${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} added your payment${amount && ` of ${amount}`}`,
		many: (count, kind) => `${count} new ${{ expenses: 'expenses', payments: 'payments', both: 'expenses and payments' }[kind]}`
	},
	ca: {
		locale: 'ca-ES',
		group: (name) => (/^grup\b/i.test(name) ? name : `Grup ${name}`),
		paid: (name, title, total) => `${name} ha pagat ${gastat(title, total)}`,
		youPaid: (author, title, total) => `${author} ha apuntat que vas pagar ${gastat(title, total)}`,
		repeated: (title, total) => `S'ha apuntat ${title || 'una despesa'}${total && ` de ${total}`}`,
		share: (amount) => `La teva part és de ${amount}`,
		paidYou: (name, amount) => `${name} t'ha pagat${amount && ` ${amount}`}`,
		yourPayment: (author, amount) => `${author} ha apuntat el teu pagament${amount && ` de ${amount}`}`,
		many: (count, kind) => `${count} ${{ expenses: 'despeses noves', payments: 'pagaments nous', both: 'despeses i pagaments nous' }[kind]}`
	}
};

/** Sin saber el idioma, inglés. @param {unknown} language */
export const textsIn = (language) => (typeof language === 'string' && Object.hasOwn(texts, language) ? texts[language] : texts.en);
