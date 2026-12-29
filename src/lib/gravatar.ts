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
		url = crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)).then((digest) => {
			const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
			return `https://gravatar.com/avatar/${hash}?s=160&d=404`;
		});
		urls.set(key, url);
	}
	return url;
}

/** Fotos que ya han fallado: sin esto se pedirían otra vez en cada pantalla. */
export const withoutPhoto = new Set<string>();
