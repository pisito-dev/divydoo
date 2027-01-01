import { syncEnabled } from '../data';

/** Set by vite.config.ts: true if everything api/repeat.js needs is there. */
declare const __REPEATS__: boolean;

/** Without the server job nobody would add the following ones: better not to offer it. */
export const repeatsEnabled = syncEnabled && __REPEATS__;
