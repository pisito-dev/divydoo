<!-- Giving access by email to someone already in the list. -->
<script lang="ts">
	import { invite } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { emailErrors } from '#lib/people/people.ts';
	import TextField from '../ui/TextField.svelte';

	let { person, group, people, ondone }: { person: Person; group: Group; people: Person[]; ondone: () => void } = $props();

	let email = $state('');
	let tried = $state(false);
	let failure = $state('');
	const problem = $derived.by(() => {
		if (!tried) return '';
		return email.trim() ? (emailErrors({ [person.id]: email }, people)[person.id] ?? '') : m.email_missing();
	});

	async function send(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (problem) return focusField('email');
		try {
			await invite(group, person, email);
			ondone();
		} catch (cause) {
			failure = m.invite_failed({ reason: reasonOf(cause) });
		}
	}
</script>

<form novalidate onsubmit={send}>
	<TextField id="email" type="email" label={m.person_email({ name: person.name })} error={problem || failure} bind:value={email}>
		{#snippet action()}<button class="primary">{m.action_invite()}</button>{/snippet}
	</TextField>
</form>

<style>
	form {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
	}
</style>
