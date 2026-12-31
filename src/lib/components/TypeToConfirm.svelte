<!-- Para lo que no tiene vuelta atrás: el botón no se enciende hasta escribir lo que se pide. -->
<script lang="ts">
	import { reasonOf } from '#lib/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import TextField from './TextField.svelte';

	interface Props {
		/** Lo que hay que escribir. Dan igual las mayúsculas y los espacios de los lados. */
		expected: string;
		type?: 'text' | 'email';
		label: string;
		/** Si escribe otra cosa. */
		mismatch: string;
		/** Lo que dice el botón. */
		action: string;
		task: () => Promise<unknown>;
	}
	let { expected, type = 'text', label, mismatch, action, task }: Props = $props();

	let typed = $state('');
	/** Ha salido del campo: hasta entonces no se le dice que no coincide. */
	let left = $state(false);
	let running = $state(false);
	let failure = $state('');

	const key = (text: string) => text.trim().toLowerCase();
	const matches = $derived(key(expected) !== '' && key(typed) === key(expected));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!matches || running) return;
		running = true;
		failure = '';
		try {
			await task();
		} catch (cause) {
			failure = reasonOf(cause);
		} finally {
			running = false;
		}
	}
</script>

<form onsubmit={submit}>
	<TextField
		id="confirm-typed"
		{type}
		{label}
		placeholder={expected}
		bind:value={typed}
		disabled={running}
		error={left && typed && !matches ? mismatch : ''}
		onblur={() => (left = true)}
	/>
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<button class="danger wide" disabled={!matches || running}>{running ? m.action_deleting() : action}</button>
</form>

<style>
	form {
		margin-top: 1.4rem;
	}
</style>
