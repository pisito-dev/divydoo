import { getLocale } from './paraglide/runtime.js';
import { Refusal } from './errors.ts';
import { m } from './paraglide/messages.js';
import { db, syncEnabled } from './data';
import { freshToken } from './session';
import type { Person } from './db';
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
/** `lang` es para la tarjeta que sale en el chat (scripts/previews.js). */
export const inviteUrl = (groupId: string, code: string) => `${location.origin}/join?lang=${getLocale()}#${groupId}.${code}`;

const problems: Record<string, () => string> = {
	link: m.link_bad,
	person: m.link_bad_person,
	taken: m.link_taken,
	login: m.link_session
};

async function ask<T>(body: object, token?: string): Promise<T> {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	let response: Response;
	try {
		response = await fetch('/api/invite', { method: 'POST', headers, body: JSON.stringify(body) });
	} catch {
		throw new Refusal(m.error_offline());
	}
	const answer = await response.json().catch(() => ({}));
	if (!response.ok) {
		const problem = problems[answer.error];
		if (problem) throw new Refusal(problem(), { cause: answer.error });
		throw new Error(m.link_error(), { cause: `invite ${response.status}` });
	}
	return answer;
}

export const openInvitation = (groupId: string, code: string) => ask<Invitation>({ groupId, code });

/** Su gente, como la enseñan las listas de la app. Sin email: el servidor no los da. */
export const guestsOf = (invitation: Invitation | undefined, groupId: string): Person[] =>
	(invitation?.people ?? []).map(({ id, name }) => ({ id, name, groupId, createdAt: 0 }));

/** De qué grupo es la invitación que ha llegado por correo a ese email. */
export const openEmailed = (groupId: string, email: string) => ask<Invitation>({ groupId, email });

/** El servidor dice que ya no existe, y no que haya fallado la conexión. */
export const isGone = (failure: unknown) => failure instanceof Error && failure.cause === 'link';

export async function acceptInvitation(groupId: string, code: string, personId: string) {
	await ask({ groupId, code, personId }, await freshToken());
	// Ya hay acceso: se trae el grupo. Si esto falla, llegará en la siguiente sincronización.
	await db.cloud.sync({ purpose: 'pull', wait: true }).catch(() => {});
}
