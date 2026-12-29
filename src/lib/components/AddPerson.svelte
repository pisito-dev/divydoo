<!-- Añadir gente a un grupo: por su nombre, o de las personas que ya conoces de otros. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { addContact, addPerson, db, syncEnabled, watchContacts, type Contact } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { emailKey, nameProblem, sameName } from '#lib/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from './FieldError.svelte';

	interface Props {
		group: Group;
		people: Person[];
		onadd: (person: Pick<Person, 'id' | 'name'>) => void;
	}
	let { group, people, onadd }: Props = $props();

	const user = db.cloud.currentUser;
	const known = watchContacts();
	const suggestions = $derived(
		($known ?? []).filter((c) => c.email !== emailKey($user.email) && !people.some((p) => p.email === c.email))
	);

	let name = $state('');
	let tried = $state(false);
	let failure = $state('');
	const nameError = $derived(tried ? nameProblem(name, people) : '');

	/** Quien se llama como alguien del grupo, mientras se le busca otro nombre. */
	let clash = $state({ email: '', name: '', tried: false });
	const clashError = $derived(clash.tried ? nameProblem(clash.name, people) : '');

	const focus = () => focusField('person');
	onMount(focus);

	async function add(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (nameError) return focus();
		const trimmed = name.trim();
		name = '';
		tried = false;
		onadd({ id: await addPerson(group, trimmed), name: trimmed });
	}

	async function addKnown(contact: Contact) {
		failure = '';
		// Si ese nombre está en la lista sin email, es su sitio. Si es de otra persona, hace falta otro.
		if (people.some((p) => p.email && sameName(p.name, contact.name))) {
			clash = { ...contact, tried: false };
			return focusField('clash-name');
		}
		try {
			const id = await addContact(group, contact);
			clash.email = '';
			onadd({ id, name: contact.name });
		} catch (cause) {
			failure = m.person_add_failed({ reason: reasonOf(cause) });
		}
	}

	async function addRenamed(event: SubmitEvent) {
		event.preventDefault();
		clash.tried = true;
		if (clashError) return focusField('clash-name');
		await addKnown({ email: clash.email, name: clash.name.trim() });
	}
</script>

<form class="add" novalidate onsubmit={add}>
	<div class="field">
		<label for="person">{m.field_name()}</label>
		<div class="inline">
			<input
				id="person"
				maxlength={MAX_PERSON_NAME}
				autocomplete="off"
				aria-invalid={Boolean(nameError)}
				aria-describedby="person-error"
				bind:value={name}
			/>
			<button class="primary">{m.person_add()}</button>
		</div>
		<FieldError id="person-error" text={nameError} />
	</div>
</form>
{#if syncEnabled && suggestions.length}
	<h3>{m.person_known()}</h3>
	<ul>
		{#each suggestions as contact (contact.email)}
			<li>
				<span class="grow">{contact.name}<span class="sub">{contact.email}</span></span>
				{#if clash.email !== contact.email}
					<button class="link" aria-label={m.person_add_invite_label({ name: contact.name })} onclick={() => addKnown(contact)}>
						{m.person_add_invite()}
					</button>
				{:else}
					<form class="clash" novalidate onsubmit={addRenamed}>
						<div class="field">
							<label for="clash-name">{m.person_repeated()}</label>
							<div class="inline">
								<input
									id="clash-name"
									maxlength={MAX_PERSON_NAME}
									autocomplete="off"
									aria-invalid={Boolean(clashError)}
									aria-describedby="clash-name-error"
									bind:value={clash.name}
								/>
								<button class="primary">{m.person_add()}</button>
							</div>
							<FieldError id="clash-name-error" text={clashError} />
						</div>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
{#if failure}<p class="error small" role="alert">{failure}</p>{/if}

<style>
	form {
		margin: 0;
	}
	h3 {
		margin: 1.3rem 0 0;
		font-size: 1rem;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding-top: 0.6rem;
	}
	.clash {
		flex-basis: 100%;
	}
</style>
