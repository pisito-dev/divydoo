import { currentUser, db } from '../data';

/** What tells the server who you are. It doesn't last long, and syncing renews it. */
export async function freshToken() {
	const user = currentUser.value;
	if ((user.accessTokenExpiration?.getTime() ?? Infinity) >= Date.now() + 60_000) return user.accessToken;
	await db.cloud.sync({ purpose: 'pull', wait: true });
	return ((await db.table('$logins').get(user.userId!)) ?? user).accessToken as string | undefined;
}
