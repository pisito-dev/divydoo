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
	const offline = 'No hay conexión. Comprueba que tienes internet y prueba otra vez.';
	let response: Response;
	try {
		response = await fetch('/api/account', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await freshToken()}` },
			body: JSON.stringify(body)
		});
	} catch {
		throw new Error(offline);
	}
	if (response.status === 401) throw new Error('Tu sesión ha caducado. Ciérrala, entra otra vez y vuelve a probar.');
	if (!response.ok) throw new Error('Algo ha fallado. Prueba otra vez en un momento.');
	return response.json();
}

/** Lo que te deben o debes en ese grupo, si no estás en paz. */
async function pendingIn(groupId: string) {
	const group = await db.groups.get(groupId);
	const me = await db.people.where({ groupId }).filter((p) => isMe(p, db.cloud.currentUser.value.email)).first();
	if (!group || !me) return '';
	const { expenses, payments } = await historyOf(groupId);
	const balance = computeBalances([me.id], expenses, payments).get(me.id) ?? 0;
	return balance ? ` · ${balance > 0 ? 'Te deben' : 'Debes'} ${formatMoney(Math.abs(balance), group.currency)}` : '';
}

const what = ({ fate, to }: Fate) =>
	({ give: `Se lo queda ${to || 'otra persona del grupo'}`, leave: 'Sales del grupo', delete: 'Se borra' })[fate];

/** Grupo a grupo. Antes se envía lo que falte, para que el servidor lo sepa todo. */
export async function whatWillHappen(): Promise<{ look: Look; name: string; text: string }[]> {
	if (!navigator.onLine) throw new Error('Para eliminar tu cuenta hace falta internet.');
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

/** Sin vuelta atrás. Después no queda nada tuyo en este móvil. */
export async function deleteAccount() {
	await ask({ confirm: true });
	try {
		localStorage.clear();
	} catch {
		// Sin permiso para guardar tampoco hay nada guardado.
	}
	await db.cloud.logout({ force: true });
}
