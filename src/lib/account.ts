import { Refusal } from './errors.ts';
import { push } from './push.svelte';
import { m } from './paraglide/messages.js';
/** Eliminar tu cuenta: qué pasará con cada grupo, y hacerlo. */
import { computeBalances } from './balances';
import { db, isMe } from './data';
import { historyOf } from './data/base';
import { groupLook, type Look } from './look';
import { formatMoney } from './money';
import { freshToken } from './session';

interface Fate {
	id: string;
	name: string;
	fate: 'delete' | 'leave' | 'give';
	/** Quién se queda el grupo. */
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

/** Lo que te deben o debes en ese grupo, si no estás en paz. */
async function pendingIn(groupId: string) {
	const group = await db.groups.get(groupId);
	const me = await db.people.where({ groupId }).filter((p) => isMe(p, db.cloud.currentUser.value.email)).first();
	if (!group || !me) return '';
	const { expenses, payments } = await historyOf(groupId);
	const balance = computeBalances([me.id], expenses, payments).get(me.id) ?? 0;
	if (!balance) return '';
	const amount = formatMoney(Math.abs(balance), group.currency);
	return `\n${balance > 0 ? m.account_owed({ amount }) : m.account_owes({ amount })}`;
}

function what({ fate, to }: Fate) {
	if (fate === 'leave') return m.account_fate_leave();
	if (fate === 'delete') return m.account_fate_delete();
	return to ? m.account_fate_give({ name: to }) : m.account_fate_give_someone();
}

/** Grupo a grupo. Antes se envía lo que falte, para que el servidor lo sepa todo. */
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

/** Sin vuelta atrás. */
export async function deleteAccount() {
	await ask({ confirm: true });
	await forgetAll();
}

/**
 * Si la cuenta se ha eliminado desde otro dispositivo, sale también en este. Si no, seguiría dentro un rato
 * y lo que apuntara se guardaría a nombre de nadie. Devuelve si ha salido.
 */
export async function leaveIfDeleted(): Promise<boolean> {
	const { exists } = await ask<{ exists?: boolean }>({ check: true });
	if (exists !== false) return false;
	await forgetAll();
	return true;
}

/** Que no quede nada tuyo en este móvil. */
async function forgetAll() {
	try {
		localStorage.clear();
	} catch {
		// Sin permiso para guardar tampoco hay nada guardado.
	}
	await push.forget();
	await db.cloud.logout({ force: true });
}
