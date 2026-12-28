export type Category =
	| 'food' | 'drinks' | 'groceries' | 'transport' | 'home' | 'bed' | 'travel' | 'gift' | 'ticket' | 'screen' | 'shopping' | 'health' | 'pets' | 'other';

export const categoryNames: Record<Category, string> = {
	food: 'Comidas',
	drinks: 'Bebidas',
	groceries: 'Súper',
	transport: 'Transporte',
	home: 'Casa',
	bed: 'Alojamiento',
	travel: 'Viajes',
	gift: 'Regalos',
	ticket: 'Ocio',
	screen: 'Suscripciones',
	shopping: 'Tiendas',
	health: 'Salud',
	pets: 'Mascotas',
	other: 'Otros'
};

export const categories = Object.keys(categoryNames) as Category[];

const words: [Category, string][] = [
	['food', 'cena comida almuerzo desayuno merienda brunch restaurante pizza sushi tapa menu hamburguesa burger kebab bocadillo helado paella calcotada barbacoa sopar dinar esmorzar'],
	['drinks', 'cerveza birra copa vino bar vermut cafe coctel cocktail chupito ronda bebida cervesa cava discoteca'],
	['groceries', 'super supermercado mercadona lidl aldi consum carrefour bonpreu caprabo compra fruta pan mercado carne pescado'],
	['transport', 'taxi uber cabify gasolina benzina diesel parking aparcamiento peaje tren metro bus autobus coche billete ferry bici moto renfe ave'],
	['bed', 'hotel hostal airbnb apartamento camping alojamiento albergue'],
	['travel', 'viaje vuelo avion aeropuerto maleta crucero vueling ryanair viatge vol'],
	['home', 'alquiler luz agua gas internet wifi piso casa limpieza mueble ikea lloguer llum aigua fibra comunidad'],
	['gift', 'regalo cumple cumpleanos flor regal boda'],
	['ticket', 'entrada cine concierto teatro museo partido escape karting festival bolera excursion parque ocio'],
	['screen', 'netflix spotify hbo disney suscripcion prime youtube juego'],
	['shopping', 'ropa zapato zapatilla camiseta tienda libro amazon zara decathlon sabata'],
	['health', 'farmacia medico dentista gimnasio pastilla optica fisio'],
	['pets', 'perro gato veterinario pienso mascota gos']
];
const lookup = new Map(words.flatMap(([category, list]) => list.split(' ').map((w) => [w, category])));

const normalize = (title: string) =>
	title
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.split(/[^a-z0-9]+/)
		.filter(Boolean);

/** Lo que se ha elegido a mano para cada concepto. */
export type Learned = Map<string, Category>;

interface Categorized {
	title: string;
	/** Vacío si nadie la ha elegido a mano. */
	category?: Category | '';
	createdAt: number;
}

/** Si alguien puso «Can Paixano» en Bebidas, los demás gastos con ese nombre también lo son. */
export function learn(expenses: Categorized[]): Learned {
	const learned: Learned = new Map();
	for (const { title, category } of [...expenses].sort((a, b) => a.createdAt - b.createdAt)) {
		const key = normalize(title).join(' ');
		if (key && category && category in categoryNames) learned.set(key, category);
	}
	return learned;
}

/** La mejor suposición a partir del concepto: primero lo aprendido, después las palabras. */
export function guessCategory(title: string, learned: Learned = new Map()): Category {
	const tokens = normalize(title);
	const known = learned.get(tokens.join(' '));
	if (known) return known;
	for (const token of tokens) {
		const found = lookup.get(token) ?? lookup.get(token.replace(/s$/, '')) ?? lookup.get(token.replace(/es$/, ''));
		if (found) return found;
	}
	return 'other';
}

/** La elegida a mano manda siempre. */
export const categoryOf = (expense: Pick<Categorized, 'title' | 'category'>, learned?: Learned): Category =>
	expense.category && expense.category in categoryNames
		? expense.category
		: guessCategory(expense.title, learned);
