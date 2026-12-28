import { expect, it } from 'vitest';
import { categoryOf } from './category';

it.each([
	['Cena', 'food'],
	['Cafés con Bea', 'drinks'],
	['Compra del súper', 'groceries'],
	['Gasolina', 'transport'],
	['gas', 'home'],
	['Entradas cine', 'ticket'],
	['Regalos de cumpleaños', 'gift'],
	['Flores', 'gift'],
	['Barcelona', 'other'],
	['', 'other']
])('%s', (title, category) => expect(categoryOf(title)).toBe(category));
