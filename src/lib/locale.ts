import { m } from './paraglide/messages.js';
import { reload } from './screens';
import { getLocale, isLocale, localStorageKey, setLocale, type Locale } from './paraglide/runtime.js';

/** El inglés tiene varias formas de escribir las fechas: la del dispositivo o, si está en otro idioma, la británica. */
const english = globalThis.navigator?.languages?.find((language) => /^en-/.test(language)) ?? 'en-GB';
/** Cómo se escriben los números y las fechas en cada idioma. Al cambiarlo, la app se recarga. */
const formats: Record<Locale, string> = { en: english, es: 'es-ES', ca: 'ca-ES' };
export const LOCALE = formats[getLocale()];

export const languages: [Locale | 'auto', string][] = [
	['auto', m.language_auto()],
	['ca', 'Català'],
	['en', 'English'],
	['es', 'Español']
];

/** El elegido a mano, o el del sistema. Sin ninguno de los nuestros, inglés. */
export function chosenLanguage(): Locale | 'auto' {
	try {
		const saved = localStorage.getItem(localStorageKey);
		return isLocale(saved) ? saved : 'auto';
	} catch {
		return 'auto';
	}
}

/** Recarga la app: los textos se leen una sola vez. */
export function chooseLanguage(language: Locale | 'auto') {
	if (language === 'auto') localStorage.removeItem(localStorageKey);
	else void setLocale(language, { reload: false });
	void reload();
}

export const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
/** "Ana, Leo y Mati" */
export const listOf = (items: string[]) => new Intl.ListFormat(LOCALE).format(items);
/** "," o ".", según el idioma. */
export const decimalMark = new Intl.NumberFormat(LOCALE).formatToParts(1.5).find(({ type }) => type === 'decimal')?.value ?? '.';
