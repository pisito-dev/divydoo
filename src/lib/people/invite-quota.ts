/**
 * How many email invitations are sent a day. Every email goes out from the same account, which has a cap: without
 * this, someone could leave people trying to sign in without their code. It's kept on the device, so it stops a
 * slip, not someone set on getting around it: that's what api/_invites.js is for.
 */
import Dexie, { type Transaction } from 'dexie';
import { today } from '../common/dates';
import { Refusal } from '../common/errors';
import { MAX_INVITES } from '../common/limits';
import { m } from '../paraglide/messages.js';
import { stored } from '../device/stored';

const KEY = 'invites';

/** Today's. The day goes first: when it changes, it starts from zero. */
const sentToday = () => {
	const [day, ...sent] = stored.list(KEY);
	return day === today() ? sent : [];
};
const save = (sent: string[]) => stored.setList(KEY, [today(), ...sent]);

/** Counts one, or explains why it can't go out. Inside a transaction: if it isn't saved, it doesn't count. */
export function countInvite(groupId: string, email: string, name: string) {
	const sent = sentToday();
	const invite = `${groupId} ${email}`;
	if (sent.includes(invite)) throw new Refusal(m.reason_invited_today({ name }));
	if (sent.length >= MAX_INVITES) throw new Refusal(m.reason_invites_limit({ max: MAX_INVITES }));
	save([...sent, invite]);
	// The outermost one: with several at once, either they all go out or none.
	let transaction = Dexie.currentTransaction as Transaction & { parent?: Transaction };
	while (transaction.parent) transaction = transaction.parent;
	transaction.on('abort', () => save(sentToday().filter((other) => other !== invite)));
}

/** When signing out: they're other people's emails. */
export const forgetInvites = () => stored.set(KEY, '');
