import { db } from './data';

/** Con lo que el servidor sabe quién eres. Dura poco, y la renueva la sincronización. */
export async function freshToken() {
	const user = db.cloud.currentUser.value;
	if ((user.accessTokenExpiration?.getTime() ?? Infinity) >= Date.now() + 60_000) return user.accessToken;
	await db.cloud.sync({ purpose: 'pull', wait: true });
	return ((await db.table('$logins').get(user.userId!)) ?? user).accessToken as string | undefined;
}
