<!-- For things that can't be undone: the button stays off until the right thing is typed. With `easy`, there's nothing to type. -->
<script lang="ts">
	import { reasonOf } from '#lib/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import TextField from './TextField.svelte';

	interface Props {
		/** What has to be typed. Case and surrounding spaces don't matter. */
		expected: string;
		type?: 'text' | 'email';
		label: string;
		/** If something else is typed. */
		mismatch: string;
		/** What the button says. */
		action: string;
		task: () => Promise<unknown>;
		easy?: boolean;
	}
	let { expected, type = 'text', label, mismatch, action, task, easy = false }: Props = $props();

	let typed = $state('');
	/** They've left the field: until then they aren't told it doesn't match. */
	let left = $state(false);
	let running = $state(false);
	let failure = $state('');

	const key = (text: string) => text.trim().toLowerCase();
	const matches = $derived(easy || (key(expected) !== '' && key(typed) === key(expected)));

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
	{#if !easy}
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
	{/if}
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<button class="danger wide" disabled={!matches || running}>{running ? m.action_deleting() : action}</button>
</form>

<style>
	form {
		margin-top: 1.4rem;
	}
</style>
