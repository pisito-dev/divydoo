/**
 * Único punto de acceso a los datos. Las pantallas no tocan Dexie directamente,
 * así que cambiar de proveedor de sincronización solo afecta a este archivo y a db.ts.
 */
import { liveQuery } from 'dexie';
import { getTiedRealmId } from 'dexie-cloud-addon';
import { DivydooDB, type CustomCategory, type Expense, type Group, type Payment, type Person } from './db';
import { nameKey } from './category';
import type { Look } from './look';
import { computeBalances } from './balances';
import { withPerson } from './include';
import { hasHistory, hasLeft, sameName } from './people';
import { firstDate, missingDates, nextOf, passOn, repeatId, sameMoney, splitAmong, splitsOfNext, stoppedBy } from './repeat.js';

const databaseUrl: string | undefined = import.meta.env.VITE_DEXIE_CLOUD_URL || undefined;
export const syncEnabled = Boolean(databaseUrl);
export const db = new DivydooDB(databaseUrl);

/** Todo lo que se toca al compartir un grupo. */
const sharedTables = () => [db.groups, db.people, db.expenses, db.payments, db.categories, db.realms, db.members];

const base = () => ({ id: crypto.randomUUID() as string, createdAt: Date.now() });
/** Los hijos heredan el realm del grupo para que los vea todo el grupo. */
const inherit = (group: Group) => (group.realmId ? { realmId: group.realmId } : {});

export function today(): string {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const byArrival = (a: Person, b: Person) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1);

/** Los miembros de un grupo compartido. Vacío si solo es tuyo. */
const membersOf = async (group: Group) =>
	group.realmId === getTiedRealmId(group.id) ? db.members.where({ realmId: group.realmId }).toArray() : [];
type Member = Awaited<ReturnType<typeof membersOf>>[number];

const isMine = (member: Member) => {
	const { userId, email } = db.cloud.currentUser.value;
	return member.userId === userId || (Boolean(email) && normalize(member.email) === normalize(email));
};

/** Enseña como eliminados a los que han salido por su cuenta. */
function withLeavers(people: Person[], members: Member[]): Person[] {
	const emails = members.map((m) => normalize(m.email));
	return people.map((p) => (!p.leftAt && hasLeft(p, emails) ? { ...p, email: '', leftAt: 1 } : p));
}

/** Lo mismo, pero guardado: antes de volver a invitar a alguien hay que liberar su email. */
async function saveLeavers(groupId: string) {
	const group = await db.groups.get(groupId);
	const emails = group ? (await membersOf(group)).map((m) => normalize(m.email)) : [];
	await db.people
		.where({ groupId })
		.filter((p) => hasLeft(p, emails))
		.modify((p) => {
			p.leftAt ||= Date.now();
			p.email = '';
		});
}

/**
 * Grupos de los que has salido y que siguen aquí hasta que el servidor lo confirme. Cuando
 * desaparecen se olvidan, para que se vean si te vuelven a invitar.
 */
const LEFT = 'left-groups';
const leftGroups = (): string[] => {
	try {
		return JSON.parse(localStorage.getItem(LEFT) ?? '[]');
	} catch {
		return [];
	}
};
function setLeftGroups(ids: string[]) {
	try {
		localStorage.setItem(LEFT, JSON.stringify(ids));
	} catch {
		// Sin esto, el grupo se sigue viendo hasta que el servidor lo confirme.
	}
}
const leaving = (group: Group, members: Member[]) => leftGroups().includes(group.id) && !members.some(isMine);

// Lecturas en vivo -----------------------------------------------------------

/** Todos los grupos con lo necesario para enseñar el saldo de cada uno en la portada. */
export const watchGroups = () =>
	liveQuery(async () => {
		const [groups, everyone, expenses, payments] = await Promise.all([
			db.groups.toArray(),
			db.people.toArray(),
			db.expenses.toArray(),
			db.payments.toArray()
		]);
		const left = leftGroups();
		const pending = left.filter((id) => groups.some((group) => group.id === id));
		if (pending.length < left.length) setLeftGroups(pending);
		const visible: Group[] = [];
		const people: Person[] = [];
		for (const group of groups) {
			const members = await membersOf(group);
			if (leaving(group, members)) continue;
			visible.push(group);
			people.push(...withLeavers(everyone.filter((p) => p.groupId === group.id), members));
		}
		people.sort(byArrival);
		return visible
			.sort((a, b) => b.createdAt - a.createdAt)
			.map((group) => ({
				group,
				people: people.filter((p) => p.groupId === group.id),
				expenses: expenses.filter((e) => e.groupId === group.id),
				payments: payments.filter((p) => p.groupId === group.id)
			}));
	});

export const watchGroup = (groupId: string) =>
	liveQuery(async () => {
		const [group, people, expenses, payments, categories] = await Promise.all([
			db.groups.get(groupId),
			db.people.where({ groupId }).toArray(),
			db.expenses.where({ groupId }).toArray(),
			db.payments.where({ groupId }).toArray(),
			db.categories.where({ groupId }).sortBy('createdAt')
		]);
		const members = group ? await membersOf(group) : [];
		if (group && leaving(group, members)) return { people: [], expenses: [], payments: [], categories: [] };
		people.sort(byArrival);
		return { group, people: withLeavers(people, members), expenses, payments, categories, members };
	});

/** Los cambios de ese día. Si no hay, los del más cercano de antes; si tampoco, el primero que haya. */
export const watchRates = (date: string) =>
	liveQuery(
		async () =>
			(await db.rates.where('id').between('2', date, true, true).last()) ??
			(await db.rates.where('id').between(date, '3').first())
	);

/** Cambios guardados en este móvil que el servidor todavía no ha confirmado. */
export const watchPending = () =>
	liveQuery(async () => {
		const queues = db.tables.filter((table) => table.name.endsWith('_mutations'));
		const counts = await Promise.all(queues.map((table) => table.count()));
		return counts.reduce((sum, n) => sum + n, 0);
	});

export interface Contact {
	name: string;
	email: string;
}

/** Personas con email de cualquiera de tus grupos, una vez cada una y con su nombre más reciente. */
export const watchContacts = () =>
	liveQuery(async () => {
		const people = await db.people.filter((p) => Boolean(p.email)).toArray();
		people.sort((a, b) => a.createdAt - b.createdAt);
		const byEmail = new Map(people.map((p) => [normalize(p.email), p.name]));
		return [...byEmail]
			.map(([email, name]): Contact => ({ email, name }))
			.sort((a, b) => a.name.localeCompare(b.name, 'es'));
	});

// Escrituras -----------------------------------------------------------------

const normalize = (email = '') => email.trim().toLowerCase();

/** Una persona eres tú si está ligada al email con el que has entrado. */
export const isMe = (person: Person, email?: string) =>
	Boolean(email) && normalize(person.email) === normalize(email);

/**
 * Quien crea el grupo queda ligado a su nombre desde el principio. A los contactos se les
 * invita en la misma operación: o se crea todo, o nada.
 */
export async function createGroup(
	name: string,
	currency: string,
	myName: string,
	others: string[],
	contacts: Contact[] = [],
	look: Partial<Look> = {}
) {
	const me = db.cloud.currentUser.value;
	const group: Group = { ...base(), name, currency, ...look };
	await db.transaction('rw', sharedTables(), async () => {
		await db.groups.add(group);
		await db.people.bulkAdd(
			[myName, ...others].map((personName, i) => ({
				...base(),
				createdAt: group.createdAt + i,
				groupId: group.id,
				name: personName,
				email: i === 0 && me.isLoggedIn ? normalize(me.email) : ''
			}))
		);
		for (const contact of contacts) await addContact(group, contact);
	});
	return group.id;
}

export const addPerson = (group: Group, name: string) =>
	db.people.add({ ...base(), ...inherit(group), groupId: group.id, name, email: '' });

export const renamePerson = (personId: string, name: string) => db.people.update(personId, { name });

/** Añade a alguien conocido y lo invita. Si su nombre ya estaba en la lista sin email, usa ese. Devuelve su id. */
export const addContact = (group: Group, contact: Contact) =>
	db.transaction('rw', sharedTables(), async () => {
		await saveLeavers(group.id);
		const namesakes = await db.people.where({ groupId: group.id }).filter((p) => sameName(p.name, contact.name)).toArray();
		const free = namesakes.find((p) => !p.email);
		if (!free && namesakes.length) throw new Error(`ya hay alguien que se llama ${contact.name}`);
		const id = free?.id ?? (await addPerson((await db.groups.get(group.id)) ?? group, contact.name));
		await restorePerson(id);
		await invite(group, (await db.people.get(id))!, contact.email);
		return id;
	});

/** También el del realm, que es el que sale en los emails de invitación. */
export const renameGroup = (group: Group, name: string) =>
	db.transaction('rw', db.groups, db.realms, async () => {
		await db.groups.update(group.id, { name });
		await db.realms.update(getTiedRealmId(group.id), { name });
	});

export const setGroupLook = (group: Group, { icon, color }: Look) => db.groups.update(group.id, { icon, color });

/** Solo en un grupo vacío: lo apuntado está en la de antes. Devuelve si se ha podido. */
export const setCurrency = (groupId: string, currency: string) =>
	db.transaction('rw', db.groups, db.expenses, db.payments, async () => {
		if ((await db.expenses.where({ groupId }).count()) || (await db.payments.where({ groupId }).count())) return false;
		await db.groups.update(groupId, { currency });
		return true;
	});

export const setArchived = (groupId: string, archived: boolean) =>
	db.groups.update(groupId, { archivedAt: archived ? Date.now() : 0 });

export type ExpenseInput = Pick<
	Expense,
	'title' | 'category' | 'note' | 'paidBy' | 'splits' | 'splitMode' | 'shares' | 'date' | 'series' | 'repeat' | 'original'
>;

export const addExpense = (group: Group, id: string, input: ExpenseInput) =>
	db.expenses.add({
		...input,
		...inherit(group),
		id,
		createdAt: Date.now(),
		groupId: group.id,
		currency: group.currency
	});

export const updateExpense = (id: string, input: ExpenseInput) => db.expenses.update(id, { ...input });

/**
 * Apunta los que faltan entre un gasto que se repite y hoy, y le pasa la repetición al último.
 * Los siguientes son cosa de api/repeat.js. Devuelve cómo deshacerlo y cuántos son.
 */
export const fillSeries = (id: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const expense = await db.expenses.get(id);
		const { repeat, series } = expense ?? {};
		const nothing = { count: 0, undo: async () => {} };
		if (!expense || !repeat || !series) return nothing;
		// Igual que en el servidor: a quien ya no está no se le cobra, y sin quien pague no se apunta.
		const group = await db.groups.get(expense.groupId);
		const people = withLeavers(await db.people.where({ groupId: expense.groupId }).toArray(), group ? await membersOf(group) : []);
		const isIn = (id: string) => people.some((p) => p.id === id && !p.leftAt);
		if (stoppedBy(expense, isIn)) return nothing;
		const start = nextOf(expense);
		const left = Object.keys(start.splits).some((id) => start.splits[id] && !isIn(id));
		const among = left ? splitAmong(start, isIn) : undefined;
		const siblings = (await db.expenses.where({ groupId: expense.groupId }).toArray()).filter((e) => e.series === series);
		const taken = new Set(siblings.map((e) => e.date));
		// A uno que apuntó el servidor se le puede haber cambiado la fecha: su id sigue siendo de la de antes.
		const ids = new Set(siblings.map((e) => e.id));
		const idFor = (date: string) => (ids.has(repeatId(series, date)) ? crypto.randomUUID() : repeatId(series, date));
		const added: Expense[] = [];
		for (const date of missingDates(repeat, expense.date, today()).filter((d) => !taken.has(d))) {
			const last = added.at(-1) ?? start;
			added.push({ ...last, id: idFor(date), date, createdAt: Date.now() + added.length + 1, splits: splitsOfNext(last), ...(added.length ? {} : among), repeat: null });
		}
		if (added.length) {
			// Si aún no ha pasado la tarea del servidor, el siguiente es uno de los que se acaban de apuntar.
			const last = added[added.length - 1];
			last.repeat = passOn(repeat, repeat.next > today() ? repeat.next : firstDate(repeat, last.date, today()));
			await db.expenses.bulkAdd(added);
			await db.expenses.update(id, { repeat: null });
		}
		const undo = () =>
			db.transaction('rw', db.expenses, async () => {
				await db.expenses.bulkDelete(added.map((e) => e.id));
				await db.expenses.update(id, { repeat });
			});
		return { count: added.length, undo };
	});

export type PaymentInput = Pick<Payment, 'from' | 'to' | 'amount' | 'date'>;

export const addPayment = (group: Group, input: PaymentInput) =>
	db.payments.add({
		...base(),
		...inherit(group),
		...input,
		groupId: group.id,
		currency: group.currency
	});

/** Apunta varios pagos a la vez: o todos, o ninguno. Devuelve sus ids. */
export async function addPayments(group: Group, inputs: PaymentInput[]): Promise<string[]> {
	const payments = inputs.map((input) => ({
		...base(),
		...inherit(group),
		...input,
		groupId: group.id,
		currency: group.currency
	}));
	await db.transaction('rw', db.payments, () => db.payments.bulkAdd(payments));
	return payments.map((payment) => payment.id);
}

export const updatePayment = (id: string, input: PaymentInput) => db.payments.update(id, { ...input });

/**
 * Borra el grupo para todos, sin vuelta atrás. Al borrar el realm, el servidor quita
 * también a sus miembros e invitaciones.
 */
export const deleteGroup = (groupId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		await db.expenses.where({ groupId }).delete();
		await db.payments.where({ groupId }).delete();
		await db.categories.where({ groupId }).delete();
		await db.people.where({ groupId }).delete();
		await db.groups.delete(groupId);
		await db.realms.delete(getTiedRealmId(groupId));
	});

export type CategoryInput = Pick<CustomCategory, 'name' | 'icon' | 'color'>;

export const addCategory = (group: Group, input: CategoryInput) =>
	db.categories.add({ ...base(), ...inherit(group), ...input, groupId: group.id });

/** Las de tus demás grupos, las haya creado quien sea. De las que se llaman igual, la más nueva. */
export const watchOtherCategories = (groupId: string) =>
	liveQuery(async () => {
		const others = await db.categories.where('groupId').notEqual(groupId).sortBy('createdAt');
		return [...new Map(others.map((category) => [nameKey(category.name), category])).values()].sort((a, b) =>
			a.name.localeCompare(b.name, 'es')
		);
	});

/**
 * Si es de otro grupo, la copia a este para que la vean todos, y a partir de ahí no tienen nada
 * que ver: cambiar o borrar una no toca la otra. Devuelve el id que vale en este grupo.
 */
export const adoptCategory = (group: Group, id: string) =>
	db.transaction('rw', db.categories, async () => {
		const category = await db.categories.get(id);
		if (!category || category.groupId === group.id) return id;
		const mine = await db.categories.where({ groupId: group.id }).toArray();
		const same = mine.find(({ name }) => nameKey(name) === nameKey(category.name));
		if (same) return same.id;
		const { name, icon, color = 'violet' } = category;
		return addCategory(group, { name, icon, color });
	});

export const updateCategory = (id: string, input: CategoryInput) => db.categories.update(id, { ...input });

/**
 * Borra la categoría y, si se pide, pasa esos gastos a otra. Los demás que la tuvieran no
 * se tocan: al no encontrarla, vuelven a la automática.
 */
export const deleteCategory = (id: string, move?: { expenses: string[]; to: string }) =>
	db.transaction('rw', db.categories, db.expenses, async () => {
		if (move) await db.expenses.where('id').anyOf(move.expenses).modify({ category: move.to });
		await db.categories.delete(id);
	});

export const deleteExpense = (id: string) => db.expenses.delete(id);

/** Mete a alguien en los siguientes de cada uno. Los ya apuntados no cambian. Devuelve cómo deshacerlo. */
export const includeInRepeats = (personId: string, expenseIds: string[]) =>
	db.transaction('rw', db.expenses, async () => {
		const before: [string, Expense['repeat']][] = [];
		for (const expense of await db.expenses.bulkGet(expenseIds)) {
			const then = expense?.repeat && withPerson(expense, personId);
			if (!expense?.repeat || !then) continue;
			before.push([expense.id, expense.repeat]);
			await db.expenses.update(expense.id, { repeat: { ...expense.repeat, then } });
		}
		return () =>
			db.transaction('rw', db.expenses, async () => {
				for (const [id, repeat] of before) await db.expenses.update(id, { repeat });
			});
	});

/** El anterior de su serie, que es quien seguiría repitiéndose si este se elimina. */
export const previousInSeries = (expense: Expense, expenses: Expense[]) =>
	expenses
		.filter((e) => e.series && e.series === expense.series && e.id !== expense.id)
		.sort((a, b) => b.date.localeCompare(a.date))[0] as Expense | undefined;

/** Borra este, pero no los siguientes: la repetición pasa al anterior, con la misma fecha. */
export const deleteOnlyThis = (expense: Expense) =>
	db.transaction('rw', db.expenses, async () => {
		const saved = await db.expenses.get(expense.id);
		const previous = previousInSeries(expense, await db.expenses.where({ groupId: expense.groupId }).toArray());
		if (saved?.repeat && previous) {
			// Los siguientes iban a ser como este, no como el anterior.
			const { paidBy, splitMode, splits, shares } = nextOf(saved);
			const { then: _, ...repeat } = saved.repeat;
			const then = { paidBy, splitMode, splits, ...(shares ? { shares } : {}) };
			await db.expenses.update(previous.id, { repeat: sameMoney(then, previous) ? repeat : { ...repeat, then } });
		}
		await db.expenses.delete(expense.id);
	});
export const deletePayment = (id: string) => db.payments.delete(id);
export const deletePayments = (ids: string[]) => db.payments.bulkDelete(ids);

// Compartir ------------------------------------------------------------------

/** Quien creó el grupo. Solo esa persona lo elimina y nombra admins, y nadie puede sacarla. */
export const isOwner = (group: Group, userId?: string) => !group.owner || group.owner === userId;

/**
 * Lo que puede un admin nombrado: gestionar personas, accesos y el aspecto del grupo. No
 * lleva permiso para eliminarlo, así que el servidor tampoco le deja.
 */
export const adminPermissions = {
	manage: ['expenses', 'payments', 'categories', 'people', 'members'],
	update: { groups: ['name', 'icon', 'color', 'archivedAt', 'inviteCode'], realms: ['name'] }
};

type Access = { userId?: string; permissions?: { manage?: string | string[] } };

/** Si a ese miembro se le ha nombrado admin. Quien creó el grupo tiene `*` y no cuenta aquí. */
export const isNamedAdmin = ({ permissions }: Access) =>
	Array.isArray(permissions?.manage) && permissions.manage.includes('members');

/** Quien creó el grupo, o a quien haya nombrado. Son quienes añaden personas e invitan. */
export const isAdmin = (group: Group, userId?: string, members: Access[] = []) =>
	isOwner(group, userId) || members.some((m) => m.userId === userId && isNamedAdmin(m));

/** Nombra o quita un admin, entre quienes ya tienen invitación o están dentro. */
export const setAdmin = (group: Group, person: Person, admin: boolean) =>
	db.members
		.where({ realmId: getTiedRealmId(group.id) })
		.filter((member) => normalize(member.email) === normalize(person.email))
		.modify({ permissions: admin ? adminPermissions : guestPermissions });

/** Todo sobre gastos, pagos y categorías, aunque sean de otros. El grupo y las personas, solo el admin. */
export const guestPermissions = { manage: ['expenses', 'payments', 'categories'] };

/** Varias invitaciones a la vez: o salen todas, o ninguna. */
export const inviteAll = (group: Group, invitations: { person: Person; email: string }[]) =>
	db.transaction('rw', sharedTables(), async () => {
		for (const { person, email } of invitations) await invite(group, person, email);
	});

/** Mueve el grupo de tu espacio privado a un realm compartido, si no lo está ya. */
async function share(group: Group) {
	const groupId = group.id;
	const realmId = getTiedRealmId(groupId);
	const me = db.cloud.currentUser.value;
	const current = await db.groups.get(groupId);
	if (current?.realmId === realmId) return;
	await db.realms.put({ realmId, name: group.name, represents: 'un grupo de gastos' });
	await db.members.add({
		realmId,
		userId: me.userId,
		email: me.email,
		name: me.name,
		permissions: { manage: '*' }
	});
	await db.groups.update(groupId, { realmId });
	await db.people.where({ groupId }).modify({ realmId });
	await db.expenses.where({ groupId }).modify({ realmId });
	await db.payments.where({ groupId }).modify({ realmId });
	await db.categories.where({ groupId }).modify({ realmId });
}

/** El código del enlace de invitación. Se crea la primera vez que se comparte. */
export const createInviteCode = (group: Group) =>
	db.transaction('rw', sharedTables(), async () => {
		await share(group);
		const existing = (await db.groups.get(group.id))?.inviteCode;
		if (existing) return existing;
		const bytes = crypto.getRandomValues(new Uint8Array(16));
		const code = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
		await db.groups.update(group.id, { inviteCode: code });
		return code;
	});

/** Quien ya ha entrado se queda. */
export const cancelInviteCode = (groupId: string) => db.groups.update(groupId, { inviteCode: '' });

/** Da acceso a una persona de la lista. Cuando entre con ese email, la app ya sabrá quién es. */
export async function invite(group: Group, person: Person, address: string) {
	const email = normalize(address);
	const realmId = getTiedRealmId(group.id);
	const groupId = group.id;
	const me = db.cloud.currentUser.value;
	await db.transaction(
		'rw',
		sharedTables(),
		async () => {
			const taken = await db.people.where({ groupId }).filter((p) => normalize(p.email) === email).first();
			if (taken && taken.id !== person.id) throw new Error(`ese email ya es de ${taken.name}`);
			await db.people.update(person.id, { email });
			if (email === normalize(me.email)) return; // eres tú: ya tienes acceso

			await share(group);
			await db.members.add({
				realmId,
				email,
				name: person.name,
				invite: true,
				permissions: guestPermissions
			});
		}
	);
}

/**
 * Quita el acceso, pero la persona sigue en la lista con sus gastos. Anula también el enlace
 * de invitación: si no, podría volver a entrar con él.
 */
export const revoke = (group: Group, person: Person) =>
	db.transaction('rw', db.groups, db.people, db.members, async () => {
		if ((await db.groups.get(group.id))?.inviteCode) await cancelInviteCode(group.id);
		const email = normalize(person.email);
		await db.members
			.where({ realmId: getTiedRealmId(group.id) })
			.filter((member) => normalize(member.email) === email)
			.delete();
		await db.people.update(person.id, { email: '' });
	});

/**
 * Saca a alguien del grupo. Si tiene gastos o pagos, se conserva su nombre para que las
 * cuentas cuadren, y se le puede recuperar.
 */
export const removePerson = (group: Group, person: Person) =>
	db.transaction('rw', sharedTables(), async () => {
		const expenses = await db.expenses.where({ groupId: group.id }).toArray();
		const payments = await db.payments.where({ groupId: group.id }).toArray();
		if (computeBalances([person.id], expenses, payments).get(person.id)) throw new Error('tiene cuentas pendientes');
		if (person.email) await revoke(group, person);
		if (hasHistory(person.id, expenses, payments)) await db.people.update(person.id, { leftAt: Date.now() });
		else await db.people.delete(person.id);
	});

export const restorePerson = (personId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const person = await db.people.get(personId);
		if (person) await saveLeavers(person.groupId);
		await db.people.update(personId, { leftAt: 0 });
	});

/**
 * Salir por tu cuenta: borras tu acceso y el servidor quita el grupo de tus dispositivos.
 * Quien creó el grupo no puede, porque nadie podría eliminarlo ni nombrar admins. Con cuentas
 * pendientes solo se puede si está archivado, porque ahí ya no hay forma de saldarlas.
 */
export const leaveGroup = (group: Group, me?: Person) =>
	db.transaction('rw', sharedTables(), async () => {
		if (isOwner(group, db.cloud.currentUserId)) throw new Error('el grupo es tuyo');
		if (me && !(await db.groups.get(group.id))?.archivedAt) {
			const expenses = await db.expenses.where({ groupId: group.id }).toArray();
			const payments = await db.payments.where({ groupId: group.id }).toArray();
			if (computeBalances([me.id], expenses, payments).get(me.id)) throw new Error('tienes cuentas pendientes');
		}
		setLeftGroups([...new Set([...leftGroups(), group.id])]);
		await db.members.where({ realmId: getTiedRealmId(group.id) }).filter(isMine).delete();
	});

export const watchMembers = (groupId: string) =>
	liveQuery(() => db.members.where({ realmId: getTiedRealmId(groupId) }).toArray());

/**
 * Pone al día datos de antes de la primera versión publicada: borra lo que solo estaba
 * marcado como borrado y da a los invitados los permisos actuales. Se puede quitar cuando
 * todos los móviles hayan abierto la app una vez.
 */
export async function upgradeOldData() {
	const flagged = (row: object) => Boolean((row as { deletedAt?: number }).deletedAt);
	await db.expenses.filter(flagged).delete();
	await db.payments.filter(flagged).delete();
	const mine = new Set(
		(await db.groups.toArray())
			.filter((group) => group.realmId && isOwner(group, db.cloud.currentUserId))
			.map((group) => group.realmId)
	);
	await db.members
		.filter((m) => Boolean(m.invite) && !m.permissions?.manage?.includes('categories') && mine.has(m.realmId))
		.modify({ permissions: guestPermissions });
}
