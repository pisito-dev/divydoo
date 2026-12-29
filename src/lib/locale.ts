import { getLocale } from './paraglide/runtime.js';

/** Cómo se escriben los números y las fechas en cada idioma. Al cambiarlo, la app se recarga. */
const formats = { es: 'es-ES' } as const;
export const LOCALE = formats[getLocale()];

export const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
/** "Ana, Leo y Mati" */
export const listOf = (items: string[]) => new Intl.ListFormat(LOCALE).format(items);
