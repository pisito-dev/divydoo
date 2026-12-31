import { fingerprint } from './fingerprint';
import { emailKey } from './people';

const urls = new Map<string, Promise<string>>();

/**
 * Dirección de la foto de Gravatar de un email. A Gravatar solo le llega su huella (SHA-256).
 * Si no hay foto responde 404, y se quedan las iniciales.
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

/** Fotos que ya han fallado: sin esto se pedirían otra vez en cada pantalla. */
export const withoutPhoto = new Set<string>();
