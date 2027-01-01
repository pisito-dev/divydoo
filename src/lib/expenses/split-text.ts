import type { Person } from '../db';
import { listOf } from '../common/locale.svelte';
import { m } from '../paraglide/messages.js';
import { nameIn } from '../people/people';
import type { SplitDraft } from './split-draft.svelte';

/** "You pay" or "Leo pays". */
export const payerText = (paidBy: string, people: Person[], me?: string) =>
	paidBy === me ? m.split_you_pay() : m.split_pays({ name: nameIn(people, paidBy) });

/** The split in a few words: "Evenly", "Among all 4", "Only Leo"… */
export function splitText(split: SplitDraft, people: Person[], me?: string) {
	if (split.mode === 'exact') return m.split_each_own();
	if (split.mode === 'shares') return m.split_shares();
	const inside = people.filter((p) => split.included[p.id]);
	if (!inside.length) return m.split_nobody();
	if (inside.length === 1) return inside[0].id === me ? m.split_only_you() : m.split_only({ name: inside[0].name });
	if (inside.length === people.length) return people.length === 2 ? m.split_half() : m.split_all({ count: people.length });
	if (inside.length > 3) return m.split_some({ count: inside.length, total: people.length });
	return m.split_between({ names: listOf(inside.map((p) => (p.id === me ? m.you_in_list() : p.name))) });
}
