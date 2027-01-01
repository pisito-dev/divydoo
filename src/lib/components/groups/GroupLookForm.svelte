<!-- Settings: changing the group's icon and color. -->
<script lang="ts">
	import { setGroupLook } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { tryTo } from '#lib/ui/try-to.ts';
	import LookPicker from './LookPicker.svelte';

	let { group, ondone }: { group: Group; ondone: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let look = $state({ ...groupLook(group) });

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (await tryTo(() => setGroupLook(group, $state.snapshot(look)))) ondone();
	}
</script>

<form class="panel" aria-label={m.group_look()} onsubmit={save}>
	<LookPicker bind:icon={look.icon} bind:color={look.color} />
	<div class="actions end">
		<button class="primary">{m.action_save()}</button>
	</div>
</form>

<style>
	.panel {
		gap: 0.8rem;
		margin: 0;
		padding-top: 0.2rem;
	}
</style>
