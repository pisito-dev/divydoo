import { emailKey } from './people';

/** La huella (SHA-256) de un email: no se puede leer, pero sale siempre la misma. */
export async function fingerprint(email: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(emailKey(email)));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
