import { writable } from 'svelte/store';
import { m } from './paraglide/messages.js';
import { getLocale, isLocale, localStorageKey, overwriteGetLocale, type Locale } from './paraglide/runtime.js';

/** El inglés tiene varias formas de escribir las fechas: la del dispositivo o, si está en otro idioma, la británica. */
const english = globalThis.navigator?.languages?.find((language) => /^en-/.test(language)) ?? 'en-GB';
/** Cómo se escriben los números y las fechas en cada idioma. */
const formats: Record<Locale, string> = { en: english, es: 'es-ES', ca: 'ca-ES' };

/** El elegido a mano, o el del sistema. Sin ninguno de los nuestros, inglés. */
const detect = getLocale;
let current: Locale = detect();
overwriteGetLocale(() => current);

/** El que se está viendo. Al cambiar, el layout vuelve a pintar la app entera. */
export const language = writable<Locale>(current);
export let LOCALE = formats[current];
/** "," o ".", según el idioma. */
export let decimalMark = markOf(LOCALE);
function markOf(locale: string) {
	return new Intl.NumberFormat(locale).formatToParts(1.5).find(({ type }) => type === 'decimal')?.value ?? '.';
}

/**
 * Algo que depende del idioma y se usa mucho: se calcula una vez y otra cuando cambia. Lo que lleve
 * textos fuera de un componente tiene que ir así, o se quedaría en el idioma de antes.
 */
export function perLanguage<T>(make: () => T): () => T {
	let made: { locale: Locale; value: T } | undefined;
	return () => {
		if (made?.locale !== current) made = { locale: current, value: make() };
		return made.value;
	};
}

export const languages = perLanguage((): [Locale | 'auto', string][] => [
	['auto', m.language_auto()],
	['ca', 'Català'],
	['en', 'English'],
	['es', 'Español']
]);

export function chosenLanguage(): Locale | 'auto' {
	try {
		const saved = localStorage.getItem(localStorageKey);
		return isLocale(saved) ? saved : 'auto';
	} catch {
		return 'auto';
	}
}

export function chooseLanguage(chosen: Locale | 'auto') {
	try {
		if (chosen === 'auto') localStorage.removeItem(localStorageKey);
		else localStorage.setItem(localStorageKey, chosen);
	} catch {
		// Sin almacenamiento, el cambio dura hasta cerrar la app.
	}
	current = chosen === 'auto' ? detect() : chosen;
	LOCALE = formats[current];
	decimalMark = markOf(LOCALE);
	document.documentElement.lang = current; // para el lector de pantalla y el corrector
	language.set(current);
}

export const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
/** "Ana, Leo y Mati" */
export const listOf = (items: string[]) => new Intl.ListFormat(LOCALE).format(items);
