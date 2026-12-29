<script lang="ts">
	import {
		addContact,
		addPerson,
			db,
		invite,
		isMe,
		isNamedAdmin,
		removePerson,
		renamePerson,
		restorePerson,
		revoke,
		setAdmin,
		syncEnabled,
		watchContacts,
		watchMembers,
		type Contact
	} from '#lib/data.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import type { Catalog } from '#lib/category.ts';
	import { focusField } from '#lib/focus.ts';
	import { repeatsWithout } from '#lib/include.ts';
	import { formatMoney } from '#lib/money.ts';
	import { emailErrors, hasHistory, sameName } from '#lib/people.ts';
	import Avatar from './Avatar.svelte';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';
	import IncludeDialog from './IncludeDialog.svelte';

	interface Props {
		group: Group;
		people: Person[];
		admin: boolean;
		/** Quien creó el grupo, que es quien nombra admins. */
		owner: boolean;
		/** Vacío si no falta nadie por invitar. */
		inviteUrl: string;
		balances: Map<string, number>;
		expenses: Expense[];
		payments: Payment[];
		catalog: Catalog;
	}
	let { group, people, admin, owner, inviteUrl, balances, expenses, payments, catalog }: Props = $props();

	const user = db.cloud.currentUser;
	const members = $derived(watchMembers(group.id));
	const known = watchContacts();
	const suggestions = $derived(
		($known ?? []).filter(
			(c) => c.email !== $user.email?.toLowerCase() && !people.some((p) => p.email === c.email)
		)
	);
	let name = $state('');
	let email = $state('');
	/** Id de la persona que está desplegada. */
	let editing = $state('');
	let removeError = $state('');
	let newName = $state('');
	let adding = $state(false);
	let message = $state('');
	/** Email del contacto que se llama como alguien del grupo, mientras se le busca otro nombre. */
	let clash = $state('');
	let clashName = $state('');
	let triedClash = $state(false);
	let triedName = $state(false);
	let triedEmail = $state(false);

	/** Dos personas con el mismo nombre no se distinguirían en los gastos. */
	function checkName(text: string, personId = '') {
		const key = text.trim().toLowerCase();
		if (!key) return 'Escribe un nombre.';
		const same = people.find((p) => p.id !== personId && p.name.toLowerCase() === key);
		if (same?.leftAt) return `${same.name} ya estuvo en el grupo: puedes recuperarle en la lista.`;
		return same ? 'Ya hay alguien con ese nombre.' : '';
	}
	const nameError = $derived(triedName ? checkName(name) : '');
	const clashError = $derived(triedClash ? checkName(clashName) : '');
	const newNameError = $derived(editing ? checkName(newName, editing) : '');
	const emailError = $derived.by(() => {
		if (!triedEmail) return '';
		return email.trim() ? (emailErrors({ [editing]: email }, people)[editing] ?? '') : 'Escribe su email.';
	});

	const entered = (person: Person) => {
		const member = $members?.find((m) => m.email?.toLowerCase() === person.email);
		return !member?.rejected && !(member?.invite && !member.accepted);
	};
	const memberOf = (person: Person) => $members?.find((m) => m.email?.toLowerCase() === person.email);
	const named = (person: Person) => Boolean(person.email) && isNamedAdmin(memberOf(person) ?? {});
	const created = (person: Person) => Boolean(person.email) && memberOf(person)?.permissions?.manage === '*';
	/** A quien creó el grupo no se le puede sacar, y a un admin solo le saca quien lo creó. */
	const removable = (person: Person) => !created(person) && (owner || !named(person));

	async function toggleAdmin(person: Person) {
		if (named(person)) return setAdmin(group, person, false);
		const yes = await confirmAction({
			title: `¿Hacer admin a ${person.name}?`,
			text: 'Podrá añadir, invitar y quitar gente, cambiar el grupo y archivarlo. No podrá eliminarlo ni nombrar admins.',
			action: 'Hacer admin',
			danger: false
		});
		if (yes) await setAdmin(group, person, true);
	}

	function status(person: Person) {
		if (!person.email) return 'Sin invitar';
		if (entered(person)) return named(person) ? `Admin · ${person.email}` : person.email;
		const member = $members?.find((m) => m.email?.toLowerCase() === person.email);
		return member?.rejected ? 'Ha rechazado la invitación' : 'Invitación enviada';
	}

	function openAdd() {
		adding = true;
		name = message = clash = '';
		triedName = false;
		focusField('person');
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		message = '';
		triedName = true;
		if (nameError) return focusField('person');
		const trimmed = name.trim();
		name = '';
		triedName = false;
		const id = await addPerson(group, trimmed);
		if (!askToInclude(id, trimmed)) focusField('person'); // por si hay que añadir a más gente
	}

	/** Quien acaba de entrar, mientras se pregunta si va en los gastos que se repiten. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	function askToInclude(id: string, name: string) {
		if (!repeatsWithout(id, expenses).length) return false;
		joining = { id, name };
		return true;
	}
	function doneIncluding() {
		joining = undefined;
		if (adding) focusField('person');
	}

	async function restore(person: Person) {
		await restorePerson(person.id);
		askToInclude(person.id, person.name);
	}

	async function addKnown(contact: Contact) {
		message = '';
		// Si ese nombre está en la lista sin email, es su sitio. Si es de otra persona, hace falta otro.
		if (people.some((p) => p.email && sameName(p.name, contact.name))) {
			clash = contact.email;
			clashName = contact.name;
			triedClash = false;
			return focusField('clash-name');
		}
		try {
			const id = await addContact(group, contact);
			clash = '';
			askToInclude(id, contact.name);
		} catch (cause) {
			message = `No se ha podido añadir: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}

	async function addRenamed(event: SubmitEvent, contact: Contact) {
		event.preventDefault();
		triedClash = true;
		if (clashError) return focusField('clash-name');
		await addKnown({ ...contact, name: clashName.trim() });
	}

	/** Si no, quien sale podría volver a entrar con el enlace. */
	const linkNote = $derived(group.inviteCode ? ' El enlace de invitación dejará de valer.' : '');

	function toggle(person: Person) {
		editing = editing === person.id ? '' : person.id;
		newName = person.name;
		email = message = removeError = '';
		triedEmail = false;
	}

	async function rename(event: SubmitEvent, person: Person) {
		event.preventDefault();
		message = '';
		if (newNameError) return focusField('new-name');
		try {
			await renamePerson(person.id, newName.trim());
			editing = '';
		} catch (cause) {
			message = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}

	async function remove(person: Person) {
		const balance = balances.get(person.id) ?? 0;
		removeError = '';
		if (balance) {
			const amount = formatMoney(Math.abs(balance), group.currency);
			removeError = `${balance > 0 ? `A ${person.name} le deben` : `${person.name} debe`} ${amount}. Saldadlo antes de eliminar.`;
			return;
		}
		const used = hasHistory(person.id, expenses, payments);
		const yes = await confirmAction({
			title: `¿Eliminar a ${person.name} del grupo?`,
			text:
				(used
					? 'Sus gastos se quedan, pero no saldrá en los nuevos. Puedes recuperarle cuando quieras.'
					: 'No tiene gastos ni pagos.') + (person.email ? linkNote : ''),
			action: 'Eliminar'
		});
		if (!yes) return;
		try {
			await removePerson(group, person);
			editing = '';
		} catch (cause) {
			removeError = `No se ha podido eliminar: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}

	/** Para corregir un email mal escrito. Quien ya ha entrado solo sale eliminándole. */
	async function cancelInvitation(person: Person) {
		const yes = await confirmAction({
			title: `¿Cancelar la invitación a ${person.name}?`,
			text: `${person.email} ya no podrá entrar. Después puedes invitarle con otro email.${linkNote}`,
			action: 'Cancelar invitación'
		});
		if (yes) await revoke(group, person);
	}

	async function send(event: SubmitEvent, person: Person) {
		event.preventDefault();
		message = '';
		triedEmail = true;
		if (emailError) return focusField('email');
		try {
			await invite(group, person, email);
			email = editing = '';
			triedEmail = false;
		} catch (cause) {
			message = `No se ha podido invitar: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}
</script>

{#snippet who(person: Person)}
	<Avatar {person} {people} />
	<span class="grow">
		{person.name}{isMe(person, $user.email) ? ' (tú)' : ''}
		{#if person.leftAt}
			<span class="sub">Ya no está en el grupo</span>
		{:else if syncEnabled}
			<span class="sub">{status(person)}</span>
		{/if}
	</span>
{/snippet}

<h2>Personas</h2>
<ul class="list">
	{#each people as person (person.id)}
		{const editable = $derived(admin && !person.leftAt)}
		<li>
			{#if editable}
				<button class="row" aria-expanded={editing === person.id} onclick={() => toggle(person)}>
					{@render who(person)}
					<span class={['arrow', 'muted', { open: editing === person.id }]}><Icon name="chevron-right" /></span>
				</button>
			{:else}
				<div class="row">
					{@render who(person)}
					{#if person.leftAt && admin}
						<button class="link" aria-label="Recuperar a {person.name}" onclick={() => restore(person)}>Recuperar</button>
					{/if}
				</div>
			{/if}
			{#if editable && editing === person.id}
				<form class="invite" novalidate onsubmit={(event) => rename(event, person)}>
					<div class="field">
						<label for="new-name">Nombre</label>
						<div class="inline">
							<input id="new-name" autocomplete="off" aria-invalid={Boolean(newNameError)} aria-describedby="new-name-error" bind:value={newName} />
							<button>Guardar</button>
						</div>
						<FieldError id="new-name-error" text={newNameError} />
					</div>
				</form>
			{/if}
			{#if editable && editing === person.id && !isMe(person, $user.email) && removable(person)}
				{#if syncEnabled && (!person.email || !entered(person))}
					<form class="invite" novalidate onsubmit={(event) => send(event, person)}>
						{#if syncEnabled && !person.email}
							<div class="field">
								<label for="email">Email de {person.name}</label>
								<div class="inline">
									<input id="email" type="email" autocomplete="off" aria-invalid={Boolean(emailError)} aria-describedby="email-error" bind:value={email} />
									<button class="primary">Invitar</button>
								</div>
								<FieldError id="email-error" text={emailError} />
							</div>
						{/if}
						{#if syncEnabled && person.email && !entered(person)}
							<p class="small muted sent">Le invitaste con {person.email}</p>
						{/if}
					</form>
				{/if}
				{#if syncEnabled && person.email && ((owner && memberOf(person)) || !entered(person))}
					<ul class="options">
						{#if syncEnabled && owner && person.email && memberOf(person)}
							<li>
								<label class="row admin">
									<Icon name="shield" />
									<span class="grow">Admin<span class="sub">Gestiona el grupo</span></span>
									<!-- Se marca cuando cambian los permisos, no al pulsar: antes se pregunta. -->
									<input
										class="switch"
										type="checkbox"
										role="switch"
										checked={named(person)}
										onclick={(event) => {
											event.preventDefault();
											void toggleAdmin(person);
										}}
									/>
								</label>
							</li>
						{/if}
						{#if syncEnabled && person.email && !entered(person)}
							<li>
								<button class="row" onclick={() => cancelInvitation(person)}>
									<Icon name="ban" />
									<span class="grow">Cancelar invitación</span>
								</button>
							</li>
						{/if}
					</ul>
				{/if}
				<button class="link error delete" onclick={() => remove(person)}>Eliminar del grupo</button>
				{#if removeError}<p class="error small removal" role="alert">{removeError}</p>{/if}
			{/if}
		</li>
	{/each}
	{#if admin}
		<li>
			{#if adding}
				<div class="panel">
					<form class="add" novalidate onsubmit={add}>
						<div class="field">
							<label for="person">Nombre</label>
							<input id="person" autocomplete="off" aria-invalid={Boolean(nameError)} aria-describedby="person-error" bind:value={name} />
							<FieldError id="person-error" text={nameError} />
						</div>
						<div class="actions end">
							<button type="button" onclick={() => (adding = false)}>Cerrar</button>
							<button class="primary">Añadir</button>
						</div>
					</form>
					{#if syncEnabled && suggestions.length}
						<h3>De tus otros grupos</h3>
						<ul class="known">
							{#each suggestions as contact (contact.email)}
								<li>
									<span class="grow">{contact.name}<span class="sub">{contact.email}</span></span>
									{#if clash !== contact.email}
										<button
											class="link"
											aria-label="Añadir e invitar a {contact.name}"
											onclick={() => addKnown(contact)}>Añadir e invitar</button
										>
									{:else}
										<form class="clash" novalidate onsubmit={(event) => addRenamed(event, contact)}>
											<div class="field">
												<label for="clash-name">Nombre repetido. ¿Cómo le llamamos?</label>
												<div class="inline">
													<input id="clash-name" autocomplete="off" aria-invalid={Boolean(clashError)} aria-describedby="clash-name-error" bind:value={clashName} />
													<button class="primary">Añadir</button>
												</div>
												<FieldError id="clash-name-error" text={clashError} />
											</div>
										</form>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{:else}
				<button class="row new" onclick={openAdd}>
					<span class="tile new"><Icon name="plus" /></span>Añadir persona
				</button>
			{/if}
		</li>
	{/if}
	{#if inviteUrl}
		<li>
			<a class="row new" href={inviteUrl}>
				<span class="tile new"><Icon name="mail" /></span>
				<span class="grow">Invitar</span>
				<Icon name="chevron-right" />
			</a>
		</li>
	{/if}
</ul>
{#if message}<p class="error" role="alert">{message}</p>{/if}

{#if joining}
	<IncludeDialog person={joining} {group} {people} {expenses} {catalog} onclose={doneIncluding} />
{/if}

<style>
	.invite {
		margin: 0;
		gap: 0.7rem;
		padding: 0 0.82rem 0.8rem;
	}
	.inline {
		display: flex;
		gap: 0.6rem;
	}
	/* En su propio recuadro, para que se vea que son de esta persona y no de la lista. */
	.options {
		margin: 0 0.82rem 0.82rem;
		padding: 0;
		list-style: none;
		background: var(--bg);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		overflow: hidden;
	}
	.options li + li {
		border-top: 1px solid var(--line);
	}
	.options .row {
		min-height: 3rem;
		padding: 0.55rem 0.8rem;
	}
	.options .row:focus-visible {
		outline-offset: -3px; /* el recuadro recorta lo que sobresale */
	}
	.delete {
		display: flex;
		margin: 0 auto 0.5rem;
	}
	.removal {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
		text-align: center;
	}
	.admin {
		font-weight: 400; /* es una etiqueta, pero va como las demás filas */
		cursor: pointer;
	}
	.admin .sub {
		font-weight: 400;
	}
	.sent {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.add {
		margin: 0;
		gap: 0.8rem;
	}
	h3 {
		margin: 1.3rem 0 0;
		font-size: 1rem;
	}
	.known {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.known li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding-top: 0.6rem;
	}
	.clash {
		flex-basis: 100%;
		margin: 0;
	}
</style>
