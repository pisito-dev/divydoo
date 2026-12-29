import { db, syncEnabled } from './data';
import type { Look } from './look';

/** Lo pone vite.config.ts: si el servidor tiene la clave que hace falta para usar enlaces. */
declare const __INVITE_LINK__: boolean;
export const linksEnabled = syncEnabled && __INVITE_LINK__;

export interface Invitation {
	group: { name: string } & Partial<Look>;
	inviter: string;
	people: { id: string; name: string; taken: boolean }[];
}

/**
 * Lo que las pantallas de invitación piden a la ventana de entrar. Mientras estén abiertas
 * (`active`) no pregunta nada por su cuenta. En la del enlace espera a que se elija un nombre; en
 * la del correo, a `email`: el que hay que usar, o vacío si no se sabe.
 * `sending` dice si se está pidiendo ese código.
 */
export const joining = $state<{ active: boolean; name: string; email?: string; sending: boolean }>({
	active: false,
	name: '',
	sending: false
});

/** El código va detrás de #, que el navegador no manda a ningún servidor ni guarda en registros. */
export const inviteUrl = (groupId: string, code: string) => `${location.origin}/unirse#${groupId}.${code}`;

const problems: Record<string, string> = {
	link: 'Este enlace ya no vale. Pide uno nuevo a quien te lo mandó.',
	person: 'Ese nombre ya no está en el grupo. Elige otro.',
	taken: 'Alguien ha entrado ya con ese nombre. Elige otro.',
	login: 'Tu sesión ha caducado. Ciérrala, entra otra vez y vuelve a abrir el enlace.'
};

async function ask<T>(body: object, token?: string): Promise<T> {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	let response: Response;
	try {
		response = await fetch('/api/invite', { method: 'POST', headers, body: JSON.stringify(body) });
	} catch {
		throw new Error('No hay conexión. Comprueba que tienes internet y prueba otra vez.');
	}
	const answer = await response.json().catch(() => ({}));
	if (!response.ok) throw new Error(problems[answer.error] ?? 'No se ha podido abrir. Prueba otra vez en un momento.', { cause: answer.error });
	return answer;
}

export const openInvitation = (groupId: string, code: string) => ask<Invitation>({ groupId, code });

/** De qué grupo es la invitación que ha llegado por correo a ese email. */
export const openEmailed = (groupId: string, email: string) => ask<Invitation>({ groupId, email });
/** El servidor dice que ya no existe, y no que haya fallado la conexión. */
export const isGone = (failure: unknown) => failure instanceof Error && failure.cause === 'link';

export async function acceptInvitation(groupId: string, code: string, personId: string) {
	let user = db.cloud.currentUser.value;
	// La sesión dura poco y la renueva la sincronización.
	if ((user.accessTokenExpiration?.getTime() ?? Infinity) < Date.now() + 60_000) {
		await db.cloud.sync({ purpose: 'pull', wait: true });
		user = (await db.table('$logins').get(user.userId!)) ?? user;
	}
	await ask({ groupId, code, personId }, user.accessToken);
	// Ya hay acceso: se trae el grupo. Si esto falla, llegará en la siguiente sincronización.
	await db.cloud.sync({ purpose: 'pull', wait: true }).catch(() => {});
}
