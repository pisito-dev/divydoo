import { m } from '../paraglide/messages.js';
import { confirmChoice } from '../ui/confirm.svelte';
import { keepIncluded } from './include';
import { sameMoney, type Money, type Repeat } from './repeat.js';

/**
 * The rent goes up, or this month is different: without asking, what's already settled would change too. If the
 * money hasn't changed, it asks nothing. Returns how this expense ends up, how the following ones differ and, if
 * they change, what they'll be like (`now`). Undefined if cancelled.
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
	// If whoever pays is gone, what was chosen for the following ones is kept.
	const payer = payerLeft && repeat.then?.paidBy ? { paidBy: repeat.then.paidBy } : undefined;
	// Someone included only in the following ones isn't left out because the amount changes.
	const included = keepIncluded(money, saved, repeat.then);
	const now = { ...money, ...included, ...payer };
	if (since === 'next') return { money: saved, then: now, now };
	if (since === 'this') return { money, then: { ...saved, ...repeat.then }, now: undefined };
	return since ? { money, then: included ? { ...included, ...payer } : payer, now } : undefined;
}
