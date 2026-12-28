/** El icono de un gasto sale de su concepto: no hay que elegir nada ni guardar nada. */
export type Category =
	| 'food' | 'drinks' | 'groceries' | 'transport' | 'home' | 'bed' | 'gift' | 'ticket' | 'screen' | 'other';

export const categoryNames: Record<Category, string> = {
	food: 'Comidas',
	drinks: 'Bebidas',
	groceries: 'Compra',
	transport: 'Transporte',
	home: 'Casa',
	bed: 'Alojamiento',
	gift: 'Regalos',
	ticket: 'Entradas',
	screen: 'Suscripciones',
	other: 'Otros'
};

const words: [Category, string][] = [
	['food', 'cena comida almuerzo desayuno merienda brunch restaurante pizza sushi tapa menu hamburguesa burger kebab bocadillo helado paella calcotada barbacoa sopar dinar esmorzar'],
	['drinks', 'cerveza birra copa vino bar vermut cafe coctel cocktail chupito ronda bebida cervesa cava discoteca'],
	['groceries', 'super supermercado mercadona lidl aldi consum carrefour bonpreu caprabo compra fruta pan mercado carne pescado'],
	['transport', 'taxi uber cabify gasolina benzina diesel parking aparcamiento peaje tren metro bus autobus vuelo avion coche billete ferry bici moto renfe ave'],
	['bed', 'hotel hostal airbnb apartamento camping alojamiento albergue'],
	['home', 'alquiler luz agua gas internet wifi piso casa limpieza mueble ikea lloguer llum aigua fibra comunidad'],
	['gift', 'regalo cumple cumpleanos flor regal boda'],
	['ticket', 'entrada cine concierto teatro museo partido escape karting festival bolera excursion'],
	['screen', 'netflix spotify hbo disney suscripcion prime youtube juego']
];
const lookup = new Map(words.flatMap(([category, list]) => list.split(' ').map((w) => [w, category])));

export function categoryOf(title: string): Category {
	const tokens = title
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.split(/[^a-z0-9]+/);
	for (const token of tokens) {
		const found = lookup.get(token) ?? lookup.get(token.replace(/s$/, '')) ?? lookup.get(token.replace(/es$/, ''));
		if (found) return found;
	}
	return 'other';
}
