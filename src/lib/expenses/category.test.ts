import { expect, it } from 'vitest';
import { createCatalog } from './category';

it.each([
	['Cena', 'food'],
	['Cafés con Bea', 'drinks'],
	['Compra del súper', 'groceries'],
	['Gasolina', 'transport'],
	['gas', 'plug'],
	['Luz enero', 'plug'],
	['Alquiler', 'home'],
	['Alquiler del coche', 'transport'],
	['Compra de ropa', 'shopping'],
	['Seguro', 'plug'],
	['Pádel', 'dumbbell'],
	['Forfait', 'dumbbell'],
	['Panadería', 'groceries'],
	['Entradas cine', 'ticket'],
	['Regalos de cumpleaños', 'gift'],
	['Flores', 'gift'],
	['Vuelos a Roma', 'travel'],
	['Dinner with Bea', 'food'],
	['Groceries', 'groceries'],
	['Train tickets', 'transport'],
	['Cinema tickets', 'ticket'],
	['Car rental', 'transport'],
	['Rent', 'home'],
	['Birthday present', 'gift'],
	['Clothes shopping', 'shopping'],
	['Cerveses', 'drinks'],
	['Cañas', 'drinks'],
	['Canyes', 'drinks'],
	['Lloguer del cotxe', 'transport'],
	['Entrades del teatre', 'ticket'],
	['Assegurança', 'plug'],
	["Compra d'aniversari", 'gift'],
	['Barcelona', 'other'],
	['', 'other']
])('%s', (title, category) => expect(createCatalog().guess(title).id).toBe(category));

it('the one picked by hand wins, and is learned for the same title', () => {
	const catalog = createCatalog(
		[],
		[
			{ title: 'Can Paixano', category: 'food', createdAt: 1 },
			{ title: 'can paixanó ', category: 'drinks', createdAt: 2 },
			{ title: 'Taxi', category: '', createdAt: 3 }
		]
	);
	expect(catalog.guess('Can Paixano').id).toBe('drinks');
	expect(catalog.guess('Can Paixano 2').id).toBe('other');
	expect(catalog.of({ title: 'Cena', category: 'gift' }).id).toBe('gift');
	expect(catalog.of({ title: 'Cena', category: '' }).id).toBe('food');
});

it("the group's own are recognized by name, and if deleted it is worked out again", () => {
	const yoga = { id: 'uuid-1', name: 'Clases de yoga', icon: 'dumbbell' as const, color: 'pink' as const };
	const catalog = createCatalog([yoga]);
	expect(catalog.of({ title: 'Lo que sea', category: 'uuid-1' })).toEqual(yoga);
	expect(catalog.guess('clases de YOGA enero')).toEqual(yoga);
	expect(catalog.named('clases de yóga')).toEqual(yoga);
	expect(catalog.named('Súper')?.id).toBe('groceries');
	expect(catalog.all.at(-1)?.id).toBe('other');
	expect(createCatalog().of({ title: 'Cena', category: 'uuid-1' }).id).toBe('food');
	const { color, ...old } = yoga;
	expect(color).toBe('pink');
	expect(createCatalog([old]).get('uuid-1')?.color).toBe('violet');
});
