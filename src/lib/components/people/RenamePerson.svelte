<script lang="ts">
	import { renamePerson } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { saveError } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { MAX_PERSON_NAME } from '#lib/common/limits.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { nameProblem } from '#lib/people/people.ts';
	import TextField from '../ui/TextField.svelte';

	let { person, people, ondone }: { person: Person; people: Person[]; ondone: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let name = $state(person.name);
	let failure = $state('');
	const problem = $derived(nameProblem(name, people, person.id));

	async function save(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		if (problem) return focusField('new-name');
		try {
			await renamePerson(person.id, name.trim());
			ondone();
		} catch (cause) {
			failure = saveError(cause);
		}
	}
</script>

<form novalidate onsubmit={save}>
	<TextField id="new-name" label={m.field_name()} maxlength={MAX_PERSON_NAME} error={problem || failure} bind:value={name}>
		{#snippet action()}<button disabled={name.trim() === person.name}>{m.action_save()}</button>{/snippet}
	</TextField>
</form>

<style>
	form {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
	}
</style>
