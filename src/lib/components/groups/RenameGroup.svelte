<!-- Settings: changing the group's name. -->
<script lang="ts">
	import { renameGroup } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { saveError } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { MAX_GROUP_NAME } from '#lib/common/limits.ts';
	import { m } from '#lib/paraglide/messages.js';
	import TextField from '../ui/TextField.svelte';

	let { group, ondone }: { group: Group; ondone: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let name = $state(group.name);
	let failure = $state('');
	void focusField('group-name');

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return focusField('group-name');
		failure = '';
		try {
			await renameGroup(group, name.trim());
			ondone();
		} catch (cause) {
			failure = saveError(cause);
		}
	}
</script>

<form class="panel" novalidate onsubmit={save}>
	<TextField id="group-name" label={m.group_name()} maxlength={MAX_GROUP_NAME} error={name.trim() ? failure : m.group_name_missing()} bind:value={name}>
		{#snippet action()}<button disabled={name.trim() === group.name}>{m.action_save()}</button>{/snippet}
	</TextField>
</form>

<style>
	.panel {
		margin: 0;
		padding-top: 0.2rem;
	}
</style>
