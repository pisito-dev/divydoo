/**
 * Cuántas invitaciones por email se mandan al día. Todos los correos salen de la misma cuenta, que tiene un tope:
 * sin esto, alguien podría dejar sin su código a quien quiera entrar. Se lleva en el dispositivo, así que frena un
 * descuido, no a quien se lo quiera saltar: para eso está api/_invites.js.
 */
import Dexie, { type Transaction } from 'dexie';
import { today } from './dates';
import { Refusal } from './errors';
import { MAX_INVITES } from './limits';
import { m } from './paraglide/messages.js';
import { stored } from './stored';

const KEY = 'invites';

/** Las de hoy. Delante va el día: al cambiar, se empieza de cero. */
const sentToday = () => {
	const [day, ...sent] = stored.list(KEY);
	return day === today() ? sent : [];
};
const save = (sent: string[]) => stored.setList(KEY, [today(), ...sent]);

/** Apunta una, o explica por qué no puede salir. Dentro de una transacción: si no se guarda, no cuenta. */
export function countInvite(groupId: string, email: string, name: string) {
	const sent = sentToday();
	const invite = `${groupId} ${email}`;
	if (sent.includes(invite)) throw new Refusal(m.reason_invited_today({ name }));
	if (sent.length >= MAX_INVITES) throw new Refusal(m.reason_invites_limit({ max: MAX_INVITES }));
	save([...sent, invite]);
	// La de fuera del todo: con varias a la vez, o salen todas o ninguna.
	let transaction = Dexie.currentTransaction as Transaction & { parent?: Transaction };
	while (transaction.parent) transaction = transaction.parent;
	transaction.on('abort', () => save(sentToday().filter((other) => other !== invite)));
}

/** Al cerrar sesión: son emails de otras personas. */
export const forgetInvites = () => stored.set(KEY, '');
