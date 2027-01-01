import type { Contact } from '../data/people';
import { MAX_PERSON_NAME } from '../common/limits';
import { m } from '../paraglide/messages.js';
import { namesIn, sameName } from './people';

interface Typed {
	myName: string;
	/** The people picked from other groups. */
	picks: Contact[];
	/** By email: another name for those called the same as someone else in the group. */
	aliases: Record<string, string>;
	/** The others, typed by hand and separated by commas. */
	names: string;
}

/** Who goes in a new group besides you, and what's wrong with each name. */
export function firstPeople({ myName, picks, aliases, names }: Typed) {
	/** Emails of those who need another name: they're called the same as you or as someone further up. */
	const clashes = picks
		.filter((c, i) => sameName(c.name, myName) || picks.slice(0, i).some((other) => sameName(other.name, c.name)))
		.map((c) => c.email);
	const invited = picks.map((c) => (clashes.includes(c.email) ? { ...c, name: (aliases[c.email] ?? c.name).trim() } : c));
	const taken = [myName, ...invited.map((c) => c.name)];
	const others = namesIn(names).filter((name) => !taken.some((other) => sameName(other, name)));

	const aliasErrors: Record<string, string> = {};
	for (const { email, name } of invited.filter((c) => clashes.includes(c.email))) {
		if (!name) aliasErrors[email] = m.person_name_missing();
		else if (sameName(name, myName) || invited.some((c) => c.email !== email && sameName(c.name, name)))
			aliasErrors[email] = m.person_name_taken();
	}
	let namesError = '';
	if (!others.length && !invited.length) namesError = m.group_others_missing();
	// A field with several names can't be limited while typing.
	else if (others.some((name) => name.length > MAX_PERSON_NAME)) namesError = m.group_others_long({ max: MAX_PERSON_NAME });

	return { clashes, invited, others, aliasErrors, namesError };
}
