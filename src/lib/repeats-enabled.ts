import { syncEnabled } from './data';

/** Lo pone vite.config.ts: true si está todo lo que necesita api/repeat.js. */
declare const __REPEATS__: boolean;

/** Sin la tarea del servidor nadie apuntaría los siguientes: mejor no ofrecerlo. */
export const repeatsEnabled = syncEnabled && __REPEATS__;
