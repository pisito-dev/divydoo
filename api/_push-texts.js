/**
 * The texts of the notifications. Here and not in messages/ because the server writes them, in each device's
 * language. The title comes empty if the expense has none.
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

/** "30 € de Cena" or "un gasto de 30 €". @param {string} title @param {string} total */
const spent = (title, total) => (title ? `${total} de ${title}` : `un gasto de ${total}`);
/** "per" needs no apostrophe. @param {string} title @param {string} total */
const gastat = (title, total) => (title ? `${total} per ${title}` : `una despesa de ${total}`);

/** @type {Record<string, Texts>} */
const texts = {
	es: {
		locale: 'es-ES',
		group: (name) => (/^grupo\b/i.test(name) ? name : `Grupo ${name}`),
		paid: (name, title, total) => `${name} ha pagado ${spent(title, total)}`,
		youPaid: (author, title, total) => `${author} ha apuntado que pagaste ${spent(title, total)}`,
		repeated: (title, total) => `Se ha apuntado ${title || 'un gasto'} de ${total}`,
		share: (amount) => `Tu parte es de ${amount}`,
		paidYou: (name, amount) => `${name} te ha pagado ${amount}`,
		yourPayment: (author, amount) => `${author} ha apuntado tu pago de ${amount}`,
		many: (count, kind) => `${count} ${{ expenses: 'gastos', payments: 'pagos', both: 'gastos y pagos' }[kind]} nuevos`
	},
	en: {
		locale: 'en-GB',
		group: (name) => (/\bgroup\b/i.test(name) ? name : `${name} group`),
		paid: (name, title, total) => `${name} paid ${total} for ${title || 'an expense'}`,
		youPaid: (author, title, total) => `${author} added that you paid ${total} for ${title || 'an expense'}`,
		repeated: (title, total) => `${title || 'An expense'} for ${total} has been added`,
		share: (amount) => `Your share is ${amount}`,
		paidYou: (name, amount) => `${name} paid you ${amount}`,
		yourPayment: (author, amount) => `${author} added your payment of ${amount}`,
		many: (count, kind) => `${count} new ${{ expenses: 'expenses', payments: 'payments', both: 'expenses and payments' }[kind]}`
	},
	ca: {
		locale: 'ca-ES',
		group: (name) => (/^grup\b/i.test(name) ? name : `Grup ${name}`),
		paid: (name, title, total) => `${name} ha pagat ${gastat(title, total)}`,
		youPaid: (author, title, total) => `${author} ha apuntat que vas pagar ${gastat(title, total)}`,
		repeated: (title, total) => `S'ha apuntat ${title || 'una despesa'} de ${total}`,
		share: (amount) => `La teva part és de ${amount}`,
		paidYou: (name, amount) => `${name} t'ha pagat ${amount}`,
		yourPayment: (author, amount) => `${author} ha apuntat el teu pagament de ${amount}`,
		many: (count, kind) => `${count} ${{ expenses: 'despeses noves', payments: 'pagaments nous', both: 'despeses i pagaments nous' }[kind]}`
	}
};

/** English when the language is unknown. @param {unknown} language */
export const textsIn = (language) => (typeof language === 'string' && Object.hasOwn(texts, language) ? texts[language] : texts.en);
