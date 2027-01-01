import { fingerprint } from '../stats/fingerprint';
import { emailKey } from './people';

const urls = new Map<string, Promise<string>>();

/**
 * Address of an email's Gravatar photo. Gravatar only gets its fingerprint (SHA-256). With no photo it answers
 * 404, and the initials stay.
 */
export function gravatarUrl(email: string): Promise<string> {
	const key = emailKey(email);
	let url = urls.get(key);
	if (!url) {
		url = fingerprint(key).then((hash) => `https://gravatar.com/avatar/${hash}?s=160&d=404`);
		urls.set(key, url);
	}
	return url;
}

/** Photos that have already failed: without this they'd be requested again on every screen. */
export const withoutPhoto = new Set<string>();
