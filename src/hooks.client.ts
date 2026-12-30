import type { HandleClientError } from '@sveltejs/kit/hooks';
import { report } from '#lib/failures.ts';

/** Lo que falla al abrir una pantalla. Lo demás lo oye `watchFailures`. */
export const handleError: HandleClientError = ({ error, kind }) => {
	console.error(error);
	if (kind === 'unknown') report(error, false);
};
