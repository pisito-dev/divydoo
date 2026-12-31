import { overwriteGetLocale } from './lib/paraglide/runtime.js';

/** The tests check texts and dates in Spanish. */
overwriteGetLocale(() => 'es');
