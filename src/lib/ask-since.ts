import { m } from './paraglide/messages.js';
import { confirmChoice } from './confirm.svelte';
import { keepIncluded } from './include';
import { sameMoney, type Money, type Repeat } from './repeat.js';

/**
 * Sube el alquiler, o este mes es distinto: sin preguntar, se cambiaría también lo ya cerrado.
 * Si no ha cambiado el dinero, no pregunta nada.
 * Devuelve cómo queda este gasto, en qué cambian los siguientes y, si cambian, cómo serán (`now`). Undefined si se cancela.
 */
export async function askSince(money: Money, saved: Money, repeat: Repeat, payerLeft: boolean) {
	if (sameMoney(money, saved)) return { money: saved, then: repeat.then, now: undefined };
	const since = await confirmChoice({
		title: m.delete_expense_repeats(),
		text: m.since_text(),
		choice: {
			label: m.since_label(),
			options: [
				{ value: 'all', label: m.since_all() },
				{ value: 'next', label: m.since_next() },
				{ value: 'this', label: m.since_this() }
			]
		},
		action: m.action_save(),
		danger: false
	});
	// Si quien paga ya no está, lo elegido para los siguientes se conserva.
	const payer = payerLeft && repeat.then?.paidBy ? { paidBy: repeat.then.paidBy } : undefined;
	// A quien se metió solo en los siguientes no se le saca por cambiar el importe.
	const included = keepIncluded(money, saved, repeat.then);
	const now = { ...money, ...included, ...payer };
	if (since === 'next') return { money: saved, then: now, now };
	if (since === 'this') return { money, then: { ...saved, ...repeat.then }, now: undefined };
	return since ? { money, then: included ? { ...included, ...payer } : payer, now } : undefined;
}
