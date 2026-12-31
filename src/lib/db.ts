import Dexie, { type EntityTable } from 'dexie';
import dexieCloud from 'dexie-cloud-addon';
import type { Splits } from './balances';
import type { Category } from './category';
import type { DayRates, Original } from './rates';
import type { ForNext, Repeat } from './repeat.js';

/** `realmId` y `owner` los rellena Dexie Cloud: el realm es lo que se comparte. */
interface Synced {
	id: string;
	realmId?: string;
	owner?: string;
}
/** Un gasto o un pago. */
interface Entry extends Synced {
	/** La ha vuelto a guardar el servidor: para Dexie es como si fuera nueva, y api/notify.js no tiene que avisar. */
	resaved?: boolean;
}
export interface Group extends Synced {
	name: string;
	currency: string;
	/** Solo si se eligen a mano. Vacíos, la app los deduce del nombre. */
	icon?: Category['icon'];
	color?: Category['color'];
	createdAt: number;
	/** Código del enlace para entrar. Vacío: no hay enlace o se ha anulado. */
	inviteCode?: string;
	archivedAt?: number; // 0 o vacío: activo
}
export interface Person extends Synced {
	groupId: string;
	name: string;
	/** Email con el que entra en la app. Vacío si solo es un nombre en la lista. */
	email?: string;
	createdAt: number;
	/** Eliminada del grupo, pero con gastos o pagos que hay que conservar. 0 o vacío: sigue. */
	leftAt?: number;
}
export interface Expense extends Entry {
	groupId: string;
	title: string;
	note?: string;
	/** Solo si se elige a mano. Vacía, la app la deduce del concepto. */
	category?: string;
	/** La del grupo. */
	currency: string;
	/** Si se pagó en otra moneda. */
	original?: Original | null;
	paidBy: string;
	/** Cuánto le toca a cada persona. El total es la suma. */
	splits: Splits;
	splitMode: 'equal' | 'shares' | 'exact';
	/** Solo con `shares`: cuántas partes cuenta cada persona, para poder volver a editarlo. */
	shares?: Record<string, number>;
	date: string; // AAAA-MM-DD
	createdAt: number;
	/** Lo que tienen en común un gasto que se repite y los que han salido de él. */
	series?: string;
	/** Solo en el último de la serie: los siguientes los apunta api/repeat.js. null: ya no se repite. */
	repeat?: Repeat | null;
	/** Lo último que se ha cambiado para los siguientes, hasta que se apunte uno. */
	forNext?: ForNext | null;
}
export interface Payment extends Entry {
	groupId: string;
	from: string;
	to: string;
	amount: number;
	currency: string;
	date: string;
	createdAt: number;
}

/** Categoría creada por el grupo. */
export interface CustomCategory extends Synced, Omit<Category, 'color'> {
	color?: Category['color'];
	groupId: string;
	createdAt: number;
}

/** Un dispositivo con los avisos activados. Lo lee api/notify.js. */
export interface Device extends Synced {
	/** La dirección que le da su navegador, y las claves para que solo él pueda leer el aviso. */
	endpoint: string;
	keys: { p256dh: string; auth: string };
	language: string;
	/** Grupos silenciados. */
	muted?: string[];
	createdAt: number;
}

export class DivydooDB extends Dexie {
	groups!: EntityTable<Group, 'id'>;
	people!: EntityTable<Person, 'id'>;
	expenses!: EntityTable<Expense, 'id'>;
	payments!: EntityTable<Payment, 'id'>;
	categories!: EntityTable<CustomCategory, 'id'>;
	/** Solo lectura: los pone el servidor y los ven todos. Además de una fila por día, hay una con la cuenta de consultas. */
	rates!: EntityTable<DayRates, 'id'>;
	devices!: EntityTable<Device, 'id'>;

	constructor(databaseUrl?: string) {
		super('divydoo', { addons: [dexieCloud] });
		// Los ids son UUID generados en el móvil: se puede crear todo sin conexión.
		this.version(1).stores({
			groups: 'id',
			people: 'id, groupId',
			expenses: 'id, groupId',
			payments: 'id, groupId'
		});
		this.version(2).stores({ categories: 'id, groupId' });
		this.version(3).stores({ rates: 'id' });
		this.version(4).stores({ devices: 'id' });
		if (databaseUrl) {
			this.cloud.configure({
				databaseUrl,
				requireAuth: true,
				customLoginGui: true,
				socialAuth: false
			});
		}
	}
}
