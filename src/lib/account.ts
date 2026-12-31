/** Deleting your account: what will happen to each group, and doing it. */
import { Refusal } from './errors';
import { m } from './paraglide/messages.js';
import { computeBalances } from './balances';
import { db, isMe } from './data';
import { historyOf, withCurrency } from './data/entries';
import { groupLook, type Look } from './look';
import { wipe } from './logout';
import { formatMoney } from './money';
import { freshToken } from './session';

interface Fate {
	id: string;
	name: string;
	fate: 'delete' | 'leave' | 'give';
	/** Who gets the group. */
	to?: string;
}

async function ask<T>(body: object): Promise<T> {
	const offline = m.error_offline();
	let response: Response;
	try {
		response = await fetch('/api/account', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await freshToken()}` },
			body: JSON.stringify(body)
		});
	} catch {
		throw new Refusal(offline);
	}
	if (response.status === 401) throw new Refusal(m.error_session());
	if (!response.ok) throw new Error(m.error_unknown(), { cause: `account ${response.status}` });
	return response.json();
}

/** What you're owed or owe in that group, if you aren't settled. */
async function pendingIn(groupId: string) {
	const group = await db.groups.get(groupId);
	const me = await db.people.where({ groupId }).filter((p) => isMe(p, db.cloud.currentUser.value.email)).first();
	if (!group || !me) return '';
	const history = await historyOf(groupId);
	const balance = computeBalances([me.id], history.expenses, history.payments).get(me.id) ?? 0;
	if (!balance) return '';
	const amount = formatMoney(Math.abs(balance), withCurrency(group, history).currency);
	return `\n${balance > 0 ? m.account_owed({ amount }) : m.account_owes({ amount })}`;
}

function what({ fate, to }: Fate) {
	if (fate === 'leave') return m.account_fate_leave();
	if (fate === 'delete') return m.account_fate_delete();
	return to ? m.account_fate_give({ name: to }) : m.account_fate_give_someone();
}

/** Group by group. Anything unsent goes first, so that the server knows everything. */
export async function whatWillHappen(): Promise<{ look: Look; name: string; text: string }[]> {
	if (!navigator.onLine) throw new Refusal(m.account_offline());
	await db.cloud.sync({ purpose: 'push', wait: true });
	const { groups } = await ask<{ groups: Fate[] }>({});
	const order = ['give', 'leave', 'delete'];
	groups.sort((a, b) => order.indexOf(a.fate) - order.indexOf(b.fate) || a.name.localeCompare(b.name));
	return Promise.all(
		groups.map(async (group) => ({
			look: groupLook((await db.groups.get(group.id)) ?? group),
			name: group.name,
			text: what(group) + (group.fate === 'delete' ? '' : await pendingIn(group.id))
		}))
	);
}

/** No way back. */
export async function deleteAccount() {
	await ask({ confirm: true });
	await wipe();
}

/**
 * If the account was deleted from another device, this one signs out too. Otherwise it would stay in for a while
 * and whatever it added would be saved under nobody's name. Returns whether it signed out.
 */
export async function leaveIfDeleted(): Promise<boolean> {
	const { exists } = await ask<{ exists?: boolean }>({ check: true });
	if (exists !== false) return false;
	await wipe();
	return true;
}
