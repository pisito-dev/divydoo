import { overwriteGetLocale } from './lib/paraglide/runtime.js';

/** Los tests comprueban textos y fechas en español. */
overwriteGetLocale(() => 'es');
