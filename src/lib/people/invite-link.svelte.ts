import { getLocale } from '../paraglide/runtime.js';
import { Refusal } from '../common/errors';
import { m } from '../paraglide/messages.js';
import { db, syncEnabled } from '../data';
import { freshToken } from '../account/session';
import type { Person } from '../db';
import type { Look } from '../groups/look';

/** Set by vite.config.ts: whether the server has the key needed to use links. */
declare const __INVITE_LINK__: boolean;
export const linksEnabled = syncEnabled && __INVITE_LINK__;

export interface Invitation {
	group: { name: string } & Partial<Look>;
	inviter: string;
	people: { id: string; name: string; taken: boolean }[];
}

/**
 * What the invitation screens ask of the sign-in dialog. While they're open (`active`) it asks nothing by itself.
 * On the link's one it waits for a name to be picked; on the email's one, for `email`: the one to use, or empty if
 * unknown. `sending` says whether that code is being requested.
 */
export const joining = $state<{ active: boolean; name: string; email?: string; sending: boolean }>({
	active: false,
	name: '',
	sending: false
});

/** The code goes after #, which the browser doesn't send to any server or keep in logs. */
/** `lang` is for the card shown in the chat (scripts/previews.js). */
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

/** Its people, the way the app's lists show them. Without emails: the server doesn't give them. */
export const guestsOf = (invitation: Invitation | undefined, groupId: string): Person[] =>
	(invitation?.people ?? []).map(({ id, name }) => ({ id, name, groupId, createdAt: 0 }));

/** Which group the invitation emailed to that address is for. */
export const openEmailed = (groupId: string, email: string) => ask<Invitation>({ groupId, email });

/** The server says it no longer exists, and not that the connection failed. */
export const isGone = (failure: unknown) => failure instanceof Error && failure.cause === 'link';

export async function acceptInvitation(groupId: string, code: string, personId: string) {
	await ask({ groupId, code, personId }, await freshToken());
	// There's access now: the group is fetched. If this fails, it'll arrive with the next sync.
	await db.cloud.sync({ purpose: 'pull', wait: true }).catch(() => {});
}
