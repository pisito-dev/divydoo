import Dexie, { type EntityTable } from 'dexie';
import dexieCloud from 'dexie-cloud-addon';
import type { Splits } from './money/balances';
import type { Category } from './expenses/category';
import type { DayRates, Original } from './money/rates';
import type { ForNext, Repeat } from './recurring/repeat.js';

/** `realmId` and `owner` are filled in by Dexie Cloud: the realm is what gets shared. */
interface Synced {
	id: string;
	realmId?: string;
	owner?: string;
}
/** An expense or a payment. */
interface Entry extends Synced {
	/** The server has saved it again: for Dexie it's as if it were new, and api/notify.js mustn't announce it. */
	resaved?: boolean;
}
export interface Group extends Synced {
	name: string;
	currency: string;
	/** Only if picked by hand. Empty, the app works them out from the name. */
	icon?: Category['icon'];
	color?: Category['color'];
	createdAt: number;
	/** Code of the link to join. Empty: there's no link or it has been cancelled. */
	inviteCode?: string;
	archivedAt?: number; // 0 or empty: active
}
export interface Person extends Synced {
	groupId: string;
	name: string;
	/** Email they sign in to the app with. Empty if it's just a name in the list. */
	email?: string;
	createdAt: number;
	/** Removed from the group, but with expenses or payments to be kept. 0 or empty: still in it. */
	leftAt?: number;
}
export interface Expense extends Entry {
	groupId: string;
	title: string;
	note?: string;
	/** Only if picked by hand. Empty, the app works it out from the title. */
	category?: string;
	/** The group's. */
	currency: string;
	/** If it was paid in another currency. */
	original?: Original | null;
	paidBy: string;
	/** Each person's part. The total is the sum. */
	splits: Splits;
	splitMode: 'equal' | 'shares' | 'exact';
	/** Only with `shares`: how many shares each person counts as, to be able to edit it again. */
	shares?: Record<string, number>;
	date: string; // YYYY-MM-DD
	createdAt: number;
	/** What a repeating expense and the ones that came out of it have in common. */
	series?: string;
	/** Only on the last one in the series: api/repeat.js adds the following ones. null: it no longer repeats. */
	repeat?: Repeat | null;
	/** The latest change made for the following ones, until one is added. */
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

/** Category created by the group. */
export interface CustomCategory extends Synced, Omit<Category, 'color'> {
	color?: Category['color'];
	groupId: string;
	createdAt: number;
}

/** A device with notifications turned on. Read by api/notify.js. */
export interface Device extends Synced {
	/** The address its browser gives it, and the keys so that only it can read the notification. */
	endpoint: string;
	keys: { p256dh: string; auth: string };
	language: string;
	/** Muted groups. */
	muted?: string[];
	createdAt: number;
}

export class DivydooDB extends Dexie {
	groups!: EntityTable<Group, 'id'>;
	people!: EntityTable<Person, 'id'>;
	expenses!: EntityTable<Expense, 'id'>;
	payments!: EntityTable<Payment, 'id'>;
	categories!: EntityTable<CustomCategory, 'id'>;
	/** Read-only: the server sets them and everyone sees them. Besides a row per day, there's one with the request count. */
	rates!: EntityTable<DayRates, 'id'>;
	devices!: EntityTable<Device, 'id'>;

	constructor(databaseUrl?: string) {
		super('divydoo', { addons: [dexieCloud] });
		// Ids are UUIDs generated on the phone: everything can be created offline.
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
