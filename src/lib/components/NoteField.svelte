<!-- An expense's note. Hardly ever needed: without one, only the way to add it shows. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { focusField } from '#lib/ui/focus.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { value = $bindable() }: { value: string } = $props();
	let open = $state(untrack(() => Boolean(value)));

	function add() {
		open = true;
		void focusField('note');
	}
</script>

{#if open}
	<div class="field">
		<label for="note">{m.expense_note()}</label>
		<textarea id="note" rows="2" maxlength="500" bind:value></textarea>
	</div>
{:else}
	<button type="button" class="link" onclick={add}>{m.expense_add_note()}</button>
{/if}

<style>
	button {
		justify-self: start;
		margin: -0.6rem 0;
	}
</style>
