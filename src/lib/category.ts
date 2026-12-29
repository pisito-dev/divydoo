import type { ColorName } from './colors';
import type { IconName } from './icons';

export interface Category {
	id: string;
	name: string;
	icon: IconName;
	color: ColorName;
}

/** Las que vienen de serie. Su id coincide con el de su icono. */
const builtIn = {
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
} satisfies Partial<Record<IconName, string>>;
type BuiltIn = keyof typeof builtIn;

/**
 * Hay más categorías que colores: se repiten en las que no suelen salir juntas. En una escapada,
 * el transporte y el hotel van con colores distintos.
 */
const builtInColors: Record<BuiltIn, ColorName> = {
	food: 'orange',
	drinks: 'amber',
	groceries: 'green',
	transport: 'blue',
	home: 'violet',
	bed: 'violet',
	travel: 'teal',
	gift: 'pink',
	ticket: 'purple',
	screen: 'teal',
	shopping: 'pink',
	health: 'red',
	pets: 'pink',
	other: 'gray'
};

const words: [BuiltIn, string][] = [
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

interface Categorized {
	title: string;
	/** Id de la elegida a mano. Vacío, se deduce del concepto. */
	category?: string;
	createdAt: number;
}

/** Las creadas antes de que hubiera colores no tienen. */
type CustomInput = Omit<Category, 'color'> & { color?: ColorName };

/**
 * Categorías de un grupo: las de serie más las suyas. También aprende de lo elegido a mano:
 * si alguien puso «Can Paixano» en Bebidas, los demás gastos con ese nombre también lo son.
 */
export function createCatalog(custom: CustomInput[] = [], expenses: Categorized[] = []) {
	const other: Category = { id: 'other', name: builtIn.other, icon: 'other', color: builtInColors.other };
	const all: Category[] = [
		...(Object.keys(builtIn) as BuiltIn[])
			.filter((id) => id !== 'other')
			.map((id) => ({ id, name: builtIn[id], icon: id, color: builtInColors[id] })),
		...custom.map(({ id, name, icon, color = 'violet' }) => ({ id, name, icon, color })),
		other
	];
	const byId = new Map(all.map((category) => [category.id, category]));

	const learned = new Map<string, Category>();
	for (const { title, category } of [...expenses].sort((a, b) => a.createdAt - b.createdAt)) {
		const key = normalize(title).join(' ');
		const chosen = byId.get(category ?? '');
		if (key && chosen) learned.set(key, chosen);
	}

	/** La mejor suposición: lo aprendido, el nombre de una categoría del grupo y las palabras. */
	function guess(title: string): Category {
		const tokens = normalize(title);
		const known = learned.get(tokens.join(' '));
		if (known) return known;
		const named = custom.find((category) => {
			const parts = normalize(category.name);
			return parts.length > 0 && parts.every((part) => tokens.includes(part));
		});
		if (named) return byId.get(named.id) ?? other;
		for (const token of tokens) {
			const found = lookup.get(token) ?? lookup.get(token.replace(/s$/, '')) ?? lookup.get(token.replace(/es$/, ''));
			if (found) return byId.get(found) ?? other;
		}
		return other;
	}

	return {
		all,
		guess,
		get: (id: string) => byId.get(id),
		/** La elegida a mano manda. Si era una que se ha borrado, se vuelve a deducir. */
		of: (expense: Pick<Categorized, 'title' | 'category'>) =>
			byId.get(expense.category ?? '') ?? guess(expense.title),
		/** Para no repetir nombres, sin contar mayúsculas ni acentos. */
		named: (name: string) => {
			const key = normalize(name).join(' ');
			return all.find((category) => normalize(category.name).join(' ') === key);
		}
	};
}

export type Catalog = ReturnType<typeof createCatalog>;
