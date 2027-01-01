<!-- Adding people to a group: by name, or from the people you already know from others. -->
<script lang="ts">
	import { addContact, addPerson, currentUser, syncEnabled, watchContacts, type Contact } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { MAX_PERSON_NAME } from '#lib/common/limits.ts';
	import { emailKey, nameProblem, sameName } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import Icon from '../ui/Icon.svelte';
	import TextField from '../ui/TextField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		onadd: (person: Pick<Person, 'id' | 'name'>) => void;
	}
	let { group, people, onadd }: Props = $props();

	const known = watchContacts();
	const suggestions = $derived(
		($known ?? []).filter((c) => c.email !== emailKey($currentUser.email) && !people.some((p) => p.email === c.email))
	);

	let name = $state('');
	let tried = $state(false);
	let failure = $state('');
	let saving = false;
	const nameError = $derived(tried ? nameProblem(name, people) : '');

	/** Someone with the same name as someone in the group, while another name is found for them. */
	let clash = $state({ email: '', name: '', tried: false });
	const clashError = $derived(clash.tried ? nameProblem(clash.name, people) : '');

	const focus = () => focusField('person');

	async function add(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return; // on a double tap, the name is already gone and it would ask for one
		failure = '';
		tried = true;
		if (nameError) return focus();
		const trimmed = name.trim();
		name = '';
		tried = false;
		saving = true;
		try {
			onadd({ id: await addPerson(group, trimmed), name: trimmed });
		} catch (cause) {
			name = trimmed;
			failure = m.person_add_failed({ reason: reasonOf(cause) });
		}
		saving = false;
	}

	async function addKnown(contact: Contact) {
		failure = '';
		// If that name is in the list without an email, that's their place. If it's someone else's, another one is needed.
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

{#snippet submit()}<button class="primary">{m.person_add()}</button>{/snippet}

<form class="add" novalidate onsubmit={add}>
	<TextField id="person" label={m.field_name()} maxlength={MAX_PERSON_NAME} error={nameError} action={submit} bind:value={name}>
		{#if syncEnabled}<p class="small muted">{m.person_add_hint()}</p>{/if}
	</TextField>
</form>
{#if syncEnabled && suggestions.length}
	<details class="list">
		<summary class="row">
			<span class="tile"><Icon name="users" /></span>
			<span class="grow">{m.person_known({ count: suggestions.length })}</span>
			<Arrow />
		</summary>
		<ul>
			{#each suggestions as contact (contact.email)}
				<li class="row">
					<span class="grow">{contact.name}<span class="sub">{contact.email}</span></span>
					{#if clash.email !== contact.email}
						<button class="link" aria-label={m.person_add_invite_label({ name: contact.name })} onclick={() => addKnown(contact)}>
							{m.person_add_invite()}
						</button>
					{:else}
						<form class="clash" novalidate onsubmit={addRenamed}>
							<TextField
								id="clash-name"
								label={m.person_repeated()}
								maxlength={MAX_PERSON_NAME}
								error={clashError}
								action={submit}
								bind:value={clash.name}
							/>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	</details>
{/if}
{#if failure}<p class="error small" role="alert">{failure}</p>{/if}

<style>
	form {
		margin: 0;
	}
	.add {
		margin-top: 1.2rem;
	}
	.add p {
		margin: 0;
	}
	details {
		margin-top: 1rem;
	}
	li {
		flex-wrap: wrap;
	}
	.clash {
		flex-basis: 100%;
	}
</style>
