import { m } from '../paraglide/messages.js';
import { getLocale, isLocale, localStorageKey, overwriteGetLocale, type Locale } from '../paraglide/runtime.js';
import { stored } from '../device/stored';

/** English has several ways of writing dates: the device's or, if that's in another language, the British one. */
const english = globalThis.navigator?.languages?.find((language) => /^en-/.test(language)) ?? 'en-GB';
/** How numbers and dates are written in each language. */
const formats: Record<Locale, string> = { en: english, es: 'es-ES', ca: 'ca-ES' };

/** The one picked by hand, or the system's. If it's none of ours, English. */
const detect = getLocale;
// It's state: when it changes, Svelte only swaps the texts on screen, without drawing it again.
let current = $state<Locale>(detect());
overwriteGetLocale(() => current);

/** To format numbers and dates. */
export const locale = () => formats[current];

/**
 * Something that depends on the language and gets used a lot: it's worked out once, and again when it changes.
 * Anything with texts outside a component has to go like this, or it would stay in the previous language. And
 * inside the ones that are always mounted (the layout's), in a $derived.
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
	const saved = stored.get(localStorageKey);
	return isLocale(saved) ? saved : 'auto';
}

export function chooseLanguage(chosen: Locale | 'auto') {
	stored.set(localStorageKey, chosen === 'auto' ? '' : chosen);
	current = chosen === 'auto' ? detect() : chosen;
	document.documentElement.lang = current; // for the screen reader and the spell checker
}

export const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);
/** "Ana, Leo and Mati" */
export const listOf = (items: string[]) => new Intl.ListFormat(locale()).format(items);
/** "," or ".", depending on the language. */
export const decimalMark = perLanguage(
	() => new Intl.NumberFormat(locale()).formatToParts(1.5).find(({ type }) => type === 'decimal')?.value ?? '.'
);
