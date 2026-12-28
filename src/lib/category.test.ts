import { expect, it } from 'vitest';
import { categoryOf, guessCategory, learn } from './category';

it.each([
	['Cena', 'food'],
	['Cafés con Bea', 'drinks'],
	['Compra del súper', 'groceries'],
	['Gasolina', 'transport'],
	['gas', 'home'],
	['Entradas cine', 'ticket'],
	['Regalos de cumpleaños', 'gift'],
	['Flores', 'gift'],
	['Vuelos a Roma', 'travel'],
	['Barcelona', 'other'],
	['', 'other']
])('%s', (title, category) => expect(guessCategory(title)).toBe(category));

it('manda la elegida a mano, y se aprende para el mismo concepto', () => {
	const learned = learn([
		{ title: 'Can Paixano', category: 'food', createdAt: 1 },
		{ title: 'can paixanó ', category: 'drinks', createdAt: 2 },
		{ title: 'Taxi', category: '', createdAt: 3 }
	]);
	expect(guessCategory('Can Paixano', learned)).toBe('drinks');
	expect(guessCategory('Can Paixano 2', learned)).toBe('other');
	expect(categoryOf({ title: 'Cena', category: 'gift' }, learned)).toBe('gift');
	expect(categoryOf({ title: 'Cena', category: '' }, learned)).toBe('food');
	expect(categoryOf({ title: 'Cena', category: 'inventada' as 'food' })).toBe('food');
});
