import { emailKey } from '../people/people';

/** An email's fingerprint (SHA-256): it can't be read back, but it's always the same. */
export async function fingerprint(email: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(emailKey(email)));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
