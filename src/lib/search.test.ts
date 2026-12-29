import { expect, it } from 'vitest';
import { highlight, matches, wordsOf } from './search';

const marked = (text: string, query: string) =>
	highlight(text, wordsOf(query))
		.map((part) => (part.hit ? `[${part.text}]` : part.text))
		.join('');

it('no distingue mayúsculas ni tildes, ni al escribir ni en lo guardado', () => {
	expect(matches(wordsOf('CAFÉ'), ['cafe con leche'])).toBe(true);
	expect(matches(wordsOf('cafe'), ['Café'.normalize('NFD')])).toBe(true);
	expect(matches(wordsOf('peña'), ['Pena'])).toBe(true);
});

it('pide todas las palabras, cada una en cualquiera de los textos', () => {
	expect(matches(wordsOf('mati  merca '), ['Mercadona', undefined, 'Mati'])).toBe(true);
	expect(matches(wordsOf('merca eva'), ['Mercadona', '', 'Mati'])).toBe(false);
	expect(matches(wordsOf('  '), ['Luz'])).toBe(true);
});

it('señala lo encontrado sin cambiar el texto', () => {
	expect(marked('Mercadona', 'merca')).toBe('[Merca]dona');
	expect(marked('Café y más café', 'cafe')).toBe('[Café] y más [café]');
	expect(marked('Cena 🍕 niño', 'nino')).toBe('Cena 🍕 [niño]');
	expect(marked('İstanbul', 'stan')).toBe('İ[stan]bul');
	expect(marked('Luz', '')).toBe('Luz');
	expect(marked('a.*b', '.*')).toBe('a[.*]b');
});
