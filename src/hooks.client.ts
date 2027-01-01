import type { HandleClientError } from '@sveltejs/kit/hooks';
import { report } from '#lib/stats/failures.ts';

/** What fails when opening a screen. `watchFailures` hears everything else. */
export const handleError: HandleClientError = ({ error, kind }) => {
	console.error(error);
	if (kind === 'unknown') report(error, false);
};
