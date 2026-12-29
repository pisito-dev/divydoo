import type { ColorName } from './colors';
import type { IconName } from './icons';
import { m } from './paraglide/messages.js';

export interface Category {
	id: string;
	name: string;
	icon: IconName;
	color: ColorName;
}

/** Las que vienen de serie. Su id coincide con el de su icono. */
const builtIn = {
	food: m.category_food,
	drinks: m.category_drinks,
	groceries: m.category_groceries,
	transport: m.category_transport,
	home: m.category_home,
	plug: m.category_plug,
	bed: m.category_bed,
	travel: m.category_travel,
	gift: m.category_gift,
	ticket: m.category_ticket,
	dumbbell: m.category_dumbbell,
	screen: m.category_screen,
	shopping: m.category_shopping,
	health: m.category_health,
	pets: m.category_pets,
	other: m.category_other
} satisfies Partial<Record<IconName, () => string>>;
type BuiltIn = keyof typeof builtIn;

/**
 * Hay más categorías que colores: se repiten en las que no suelen salir juntas. En una escapada,
 * el transporte y el hotel van con colores distintos; en un piso, la casa y las facturas.
 */
const builtInColors: Record<BuiltIn, ColorName> = {
	food: 'orange',
	drinks: 'amber',
	groceries: 'green',
	transport: 'blue',
	home: 'violet',
	plug: 'amber',
	bed: 'violet',
	travel: 'teal',
	gift: 'pink',
	ticket: 'purple',
	dumbbell: 'lime',
	screen: 'teal',
	shopping: 'pink',
	health: 'red',
	pets: 'brown',
	other: 'gray'
};

/** En los tres idiomas a la vez: en un grupo, cada persona apunta en el suyo. Sin acentos. */
const words: [BuiltIn, string][] = [
	['food', 'cena cenita comida almuerzo desayuno merienda brunch restaurante pizza sushi tapa menu hamburguesa burger kebab bocadillo helado paella calcotada barbacoa sopar dinar esmorzar glovo aperitivo postre tarta bocata menjar apat berenar entrepa gelat postres pastis food meal dinner lunch breakfast supper snack restaurant takeaway sandwich cake dessert'],
	['drinks', 'cerveza birra copa vino bar vermut cafe coctel cocktail chupito ronda bebida cervesa cava discoteca refresco zumo beguda vi suc refresc drink beer wine coffee tea pub juice club'],
	['groceries', 'super supermercado mercadona lidl aldi consum carrefour bonpreu caprabo eroski condis alcampo hipercor ahorramas compra fruta fruteria pan panaderia mercado carne carniceria pescado verdura supermercat fruita forn pa carn carnisseria peix peixateria mercat queviure grocery supermarket bread bakery fruit vegetable meat butcher market tesco sainsbury asda walmart'],
	['transport', 'taxi uber cabify gasolina benzina diesel parking aparcamiento peaje tren metro bus autobus coche furgoneta billete ferry barco bici moto patinete renfe ave bolt freenow blablacar multa bicicleta tranvia cotxe aparcament peatge tramvia vaixell bitllet petrol fuel car cab train tram bike motorbike scooter boat toll subway underground'],
	['bed', 'hotel hostal airbnb apartamento camping alojamiento albergue booking allotjament apartament alberg accommodation apartment hostel'],
	['travel', 'viaje vuelo avion aeropuerto maleta crucero visado vueling ryanair viatge vol avio aeroport creuer visat equipatge trip travel flight plane airport luggage suitcase cruise'],
	['home', 'alquiler piso casa limpieza lavanderia mueble ikea lloguer reforma fontanero hogar mudanza pis neteja bugaderia moble lampista mudanca rent house flat cleaning cleaner laundry furniture plumber'],
	['plug', 'factura recibo luz agua gas butano electricidad calefaccion internet wifi fibra telefono comunidad seguro impuesto ibi basura llum aigua electricitat calefaccio telefon comunitat asseguranca impost rebut escombraries bill electricity water heating phone insurance tax'],
	['gift', 'regalo cumple cumpleanos flor regal boda aniversario aniversari casament gift present birthday anniversary flower wedding'],
	['ticket', 'entrada cine concierto teatro museo escape karting festival bolera excursion parque ocio cinema concert teatre museu excursio parc oci ticket movie film theatre theater museum zoo show park leisure'],
	['dumbbell', 'deporte gimnasio gym crossfit yoga pilates partido futbol padel tenis piscina surf buceo esqui ski forfait escalada rocodromo entreno esport gimnas partit tennis rocodrom entrenament sport football soccer swimming pool match climbing'],
	['screen', 'netflix spotify hbo disney suscripcion prime youtube icloud juego subscripcio joc subscription game'],
	['shopping', 'ropa zapato zapatilla camiseta tienda libro souvenir amazon zara decathlon sabata roba samarreta botiga llibre shopping clothes clothing shoe shirt shop store book'],
	['health', 'farmacia medico dentista pastilla optica fisio medicina metge optic medicament pharmacy doctor dentist medicine physio'],
	['pets', 'perro gato veterinario pienso mascota gos gat veterinari pinso dog cat vet pet']
];
/** Dicen poco por sí solas: «Alquiler del coche» es transporte, y «Compra de ropa», tiendas. */
const vague = new Set('alquiler lloguer rent compra shopping seguro asseguranca insurance factura bill recibo rebut multa ticket'.split(' '));
const lookup = new Map(words.flatMap(([category, list]) => list.split(' ').map((w) => [w, category])));

const normalize = (title: string) =>
	title
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.split(/[^a-z0-9]+/)
		.filter(Boolean);

/** Tal cual y sus posibles singulares: cenas, flores, cerveses, groceries. */
const singulars = (word: string) => [
	word,
	word.replace(/s$/, ''),
	word.replace(/es$/, ''),
	word.replace(/es$/, 'a'),
	word.replace(/ies$/, 'y')
];

/** Para saber si dos se llaman igual, sin contar mayúsculas ni acentos. Si solo hay emojis, tal cual. */
export const nameKey = (name: string) => normalize(name).join(' ') || name.trim().toLowerCase();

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
	const other: Category = { id: 'other', name: builtIn.other(), icon: 'other', color: builtInColors.other };
	const all: Category[] = [
		...(Object.keys(builtIn) as BuiltIn[])
			.filter((id) => id !== 'other')
			.map((id) => ({ id, name: builtIn[id](), icon: id, color: builtInColors[id] })),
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
		const found = tokens
			.map((token) => singulars(token).find((word) => lookup.has(word)))
			.filter((word) => word !== undefined);
		const word = found.find((word) => !vague.has(word)) ?? found[0];
		return byId.get(lookup.get(word ?? '') ?? '') ?? other;
	}

	return {
		all,
		/** Las de serie, que son las mismas en todos los grupos. */
		common: all.filter(({ id }) => id in builtIn),
		/** Las creadas por el grupo. */
		custom: all.filter(({ id }) => !(id in builtIn)),
		guess,
		get: (id: string) => byId.get(id),
		/** La elegida a mano manda. Si era una que se ha borrado, se vuelve a deducir. */
		of: (expense: Pick<Categorized, 'title' | 'category'>) =>
			byId.get(expense.category ?? '') ?? guess(expense.title),
		/** Para no repetir nombres. */
		named: (name: string) => all.find((category) => nameKey(category.name) === nameKey(name))
	};
}

export type Catalog = ReturnType<typeof createCatalog>;
