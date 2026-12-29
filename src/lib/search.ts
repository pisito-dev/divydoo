const plain = (char: string) =>
	char
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
/** Letra a letra, para que lo encontrado se pueda señalar en el texto original. */
const lettersOf = (text: string) => [...text.normalize('NFC')];
const fold = (text: string) => lettersOf(text).map(plain).join('');

/** Lo escrito, en palabras, sin contar mayúsculas ni tildes. */
export const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** Las palabras de un texto, sin signos: «EE. UU.» son «ee» y «uu». */
export const partsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Si cada palabra sale en alguno de los textos: «merca mati» es lo de Mercadona que pagó Mati. */
export function matches(words: string[], texts: (string | undefined)[]) {
	const folded = texts.map((text) => fold(text ?? ''));
	return words.every((word) => folded.some((text) => text.includes(word)));
}

/** El texto en trozos: los que coinciden con alguna palabra y los que no. */
export function highlight(text: string, words: string[]) {
	const letters = lettersOf(text);
	const folded = letters.map(plain);
	// A qué letra pertenece cada carácter de `joined`: al quitar tildes, alguna cambia de tamaño.
	const owner = folded.flatMap((chars, i) => Array.from({ length: chars.length }, () => i));
	const joined = folded.join('');
	const hit = letters.map(() => false);
	for (const word of words) {
		for (let at = joined.indexOf(word); at >= 0; at = joined.indexOf(word, at + word.length)) {
			for (let i = at; i < at + word.length; i++) hit[owner[i]] = true;
		}
	}
	const parts: { text: string; hit: boolean }[] = [];
	letters.forEach((letter, i) => {
		const last = parts.at(-1);
		if (last?.hit === hit[i]) last.text += letter;
		else parts.push({ text: letter, hit: hit[i] });
	});
	return parts;
}
