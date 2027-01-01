import { m } from '../paraglide/messages.js';
import type { Expense, Payment, Person } from '../db';

type Spent = Pick<Expense, 'paidBy' | 'splits' | 'repeat'>;
type Moved = Pick<Payment, 'from' | 'to'>;

/** To compare emails: each person may have typed theirs their own way. */
export const emailKey = (email = '') => email.trim().toLowerCase();

/** Whether they appear in any expense or payment: deleting them would throw off the accounts. */
export const hasHistory = (personId: string, expenses: Spent[], payments: Moved[]) =>
	expenses.some(({ paidBy, splits, repeat }) => [paidBy, repeat?.then?.paidBy].includes(personId) || personId in { ...splits, ...repeat?.then?.splits }) ||
	payments.some((p) => p.from === personId || p.to === personId);

/** Those still in the group, plus the removed ones needed here. */
export const present = (people: Person[], needed: (personId: string) => boolean = () => false) =>
	people.filter((p) => !p.leftAt || needed(p.id));

/**
 * Anyone leaving on their own can only delete their access, not touch the list of people. It shows because they
 * have an email but are no longer a member. Takes the members' emails.
 */
export function hasLeft(person: Pick<Person, 'email'>, memberEmails: string[]): boolean {
	const email = emailKey(person.email);
	return Boolean(email) && memberEmails.length > 0 && !memberEmails.includes(email);
}

/** Someone's name, knowing only their id. */
export const nameIn = (people: Pick<Person, 'id' | 'name'>[], personId: string) =>
	people.find(({ id }) => id === personId)?.name ?? m.person_unknown();

/** "Alba (you)" for yourself and just the name for everyone else. `me` is your id in the group. */
export const nameForYou = ({ id, name }: Pick<Person, 'id' | 'name'>, me?: string) => (id === me ? m.person_you({ name }) : name);

/** Those still in the group with neither access nor an invitation. */
export const notInvited = (people: Person[]) => people.filter((p) => !p.email && !p.leftAt);

/** "Leo, not invited" or "3 not invited". */
export const notInvitedText = (missing: Person[]) =>
	missing.length > 1 ? m.reminder_many({ count: missing.length }) : m.reminder_one({ name: missing[0]?.name ?? '' });

/** To compare names ignoring case and spaces. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The ones in a list typed by hand, separated by commas. A repeated one counts once. */
export function namesIn(text: string): string[] {
	const names = text.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
	return names.filter((name, i) => names.findIndex((other) => sameName(other, name)) === i);
}

/** Why a name isn't valid: two identical people couldn't be told apart in the expenses. */
export function nameProblem(name: string, people: Person[], ownId = ''): string {
	if (!name.trim()) return m.person_name_missing();
	const same = people.find((p) => p.id !== ownId && sameName(p.name, name));
	if (same?.leftAt) return m.person_name_gone({ name: same.name });
	return same ? m.person_name_taken() : '';
}

const isEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

/**
 * What's wrong with each person's email. `emails` goes by person id, and empty ones don't count: that person isn't
 * invited.
 */
export function emailErrors(emails: Record<string, string>, people: Person[]): Record<string, string> {
	const errors: Record<string, string> = {};
	const owner = new Map(people.filter((p) => p.email).map((p) => [emailKey(p.email), p]));
	for (const person of people) {
		const email = emailKey(emails[person.id]);
		if (!email) continue;
		const other = owner.get(email);
		if (!isEmail(email)) errors[person.id] = m.email_bad();
		else if (other && other.id !== person.id) errors[person.id] = m.email_taken({ name: other.name });
		else owner.set(email, person);
	}
	return errors;
}
