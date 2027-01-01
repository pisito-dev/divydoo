const plain = (char: string) =>
	char
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
/** Letter by letter, so that what's found can be highlighted in the original text. */
const lettersOf = (text: string) => [...text.normalize('NFC')];
const fold = (text: string) => lettersOf(text).map(plain).join('');

/** What's typed, as words, ignoring case and accents. */
export const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** A text's words, without punctuation: "U.S." is "u" and "s". */
export const partsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Whether each word is in any of the texts: "grocer mati" finds the groceries Mati paid for. */
export function matches(words: string[], texts: (string | undefined)[]) {
	const folded = texts.map((text) => fold(text ?? ''));
	return words.every((word) => folded.some((text) => text.includes(word)));
}

/** The text in pieces: the ones matching a word and the ones that don't. */
export function highlight(text: string, words: string[]) {
	const letters = lettersOf(text);
	const folded = letters.map(plain);
	// Which letter each character in `joined` belongs to: removing accents changes the size of some.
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
