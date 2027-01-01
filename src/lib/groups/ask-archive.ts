import type { Paid } from '../money/balances';
import { confirmAction } from '../ui/confirm.svelte';
import { setArchived } from '../data';
import type { Group, Person } from '../db';
import { formatMoney } from '../money/money';
import { nameForYou, nameIn } from '../people/people';
import { m } from '../paraglide/messages.js';
import { toast } from '../ui/toast.svelte';
import { tryTo } from '../ui/try-to';

/** Archives the group. If there are debts left, it asks first. Returns whether it was archived. */
export async function askArchive({ id, currency }: Group, debts: Paid[], people: Person[], me?: Person): Promise<boolean> {
	const nameOf = (id: string) => (id === me?.id ? nameForYou(me, id) : nameIn(people, id));
	if (debts.length) {
		const yes = await confirmAction({
			title: m.archive_title(),
			text: m.archive_text(),
			lines: debts.map((d) => m.debt_owes({ from: nameOf(d.from), amount: formatMoney(d.amount, currency), to: nameOf(d.to) })),
			action: m.archive_action(),
			danger: false,
		});
		if (!yes) return false;
	}
	const done = await tryTo(() => setArchived(id, true));
	if (done) toast.show(m.group_archived(), () => setArchived(id, false));
	return done;
}
