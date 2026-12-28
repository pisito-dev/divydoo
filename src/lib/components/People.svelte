<script lang="ts">
	import {
		addContact,
		addPerson,
		db,
		invite,
		isMe,
		revoke,
		syncEnabled,
		watchContacts,
		watchMembers,
		type Contact
	} from '#lib/data.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { focusField } from '#lib/focus.ts';
	import Avatar from './Avatar.svelte';
	import FieldError from './FieldError.svelte';

	let { group, people, admin }: { group: Group; people: Person[]; admin: boolean } = $props();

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
	let inviting = $state('');
	let message = $state('');
	let triedName = $state(false);
	let triedEmail = $state(false);

	const nameError = $derived.by(() => {
		const key = name.trim().toLowerCase();
		if (!triedName) return '';
		if (!key) return 'Escribe un nombre.';
		return people.some((p) => p.name.toLowerCase() === key) ? 'Ya hay alguien con ese nombre.' : '';
	});
	const emailError = $derived.by(() => {
		const key = email.trim().toLowerCase();
		if (!triedEmail) return '';
		if (!/^\S+@\S+\.\S+$/.test(key)) return 'Escribe un email válido, por ejemplo ana@ejemplo.com.';
		const taken = people.find((p) => p.email === key && p.id !== inviting);
		return taken ? `Ese email ya es de ${taken.name}.` : '';
	});

	function status(person: Person) {
		if (!person.email) return 'Sin acceso a la app';
		const member = $members?.find((m) => m.email?.toLowerCase() === person.email);
		if (member?.rejected) return `${person.email} · Invitación rechazada`;
		if (member?.invite && !member.accepted) return `${person.email} · Invitación pendiente`;
		return person.email;
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		message = '';
		triedName = true;
		if (nameError) return focusField('person');
		const trimmed = name.trim();
		name = '';
		triedName = false;
		await addPerson(group, trimmed);
	}

	async function addKnown(contact: Contact) {
		message = '';
		try {
			await addContact(group, contact);
		} catch (cause) {
			message = `No se ha podido añadir: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}

	async function removeAccess(person: Person) {
		const yes = await confirmAction({
			title: `¿Quitar el acceso a ${person.name}?`,
			text: 'Dejará de ver el grupo. Su nombre y sus gastos se quedan. Para que vuelva, tendrás que invitarle otra vez.',
			action: 'Quitar acceso'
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
			email = inviting = '';
			triedEmail = false;
		} catch (cause) {
			message = `No se ha podido invitar: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}
</script>

<h2>Personas</h2>
<ul class="list">
	{#each people as person (person.id)}
		<li>
			<div class="row">
				<Avatar {person} {people} />
				<span class="grow">
					{person.name}{isMe(person, $user.email) ? ' (tú)' : ''}
					{#if syncEnabled}<br /><span class="small muted">{status(person)}</span>{/if}
				</span>
				{#if syncEnabled && admin && !isMe(person, $user.email)}
					{#if person.email}
						<button class="link small" onclick={() => removeAccess(person)}>Quitar acceso</button>
					{:else if inviting !== person.id}
						<button
							class="link"
							aria-label="Invitar a {person.name}"
							onclick={() => {
								inviting = person.id;
								email = message = '';
								triedEmail = false;
							}}>Invitar</button
						>
					{/if}
				{/if}
			</div>
			{#if inviting === person.id && !person.email}
				<form class="invite" novalidate onsubmit={(event) => send(event, person)}>
					<div class="field">
						<label for="email">Email de {person.name}</label>
						<input id="email" type="email" autocomplete="off" aria-invalid={Boolean(emailError)} aria-describedby="email-error" bind:value={email} />
						<FieldError id="email-error" text={emailError} />
					</div>
					<div class="actions">
						<button class="primary">Enviar invitación</button>
						<button type="button" onclick={() => (inviting = '')}>Cancelar</button>
					</div>
				</form>
			{/if}
		</li>
	{/each}
</ul>
{#if admin}
	{#if syncEnabled && suggestions.length}
		<details>
			<summary>Añadir gente de tus otros grupos</summary>
			<ul class="list">
				{#each suggestions as contact (contact.email)}
					<li class="row">
						<span class="grow">{contact.name}<br /><span class="small muted">{contact.email}</span></span>
						<button
							class="link"
							aria-label="Añadir e invitar a {contact.name}"
							onclick={() => addKnown(contact)}>Añadir e invitar</button
						>
					</li>
				{/each}
			</ul>
		</details>
	{/if}
	<form class="add" onsubmit={add}>
		<div class="field">
			<label for="person">Añadir persona</label>
			<input id="person" autocomplete="off" placeholder="Nombre" aria-invalid={Boolean(nameError)} aria-describedby="person-error" bind:value={name} />
		</div>
		<button>Añadir</button>
		<div class="below"><FieldError id="person-error" text={nameError} /></div>
	</form>
{/if}
{#if message}<p class="error" role="alert">{message}</p>{/if}

<style>
	.invite {
		margin: 0;
		gap: 0.7rem;
		padding: 0 0.82rem 0.8rem;
	}
	.below {
		grid-column: 1 / -1;
		margin-top: -0.25rem;
	}
	.add {
		grid-template-columns: 1fr auto;
		align-items: end;
		gap: 0.6rem;
		margin-top: 0.8rem;
	}
</style>
