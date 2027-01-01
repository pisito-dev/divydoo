<!-- For things that can't be undone: the button stays off until the right thing is typed. -->
<script lang="ts">
	import { reasonOf } from '#lib/common/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import TextField from './TextField.svelte';

	interface Props {
		/** What the button says. */
		action: string;
		task: () => Promise<unknown>;
		/** Without it, there's nothing to type and the button is always on. */
		typing?: {
			/** Case and surrounding spaces don't matter. */
			expected: string;
			type?: 'text' | 'email';
			label: string;
			/** If something else is typed. */
			mismatch: string;
		};
	}
	let { action, task, typing }: Props = $props();

	let typed = $state('');
	/** They've left the field: until then they aren't told it doesn't match. */
	let left = $state(false);
	let running = $state(false);
	let failure = $state('');

	const key = (text: string) => text.trim().toLowerCase();
	const matches = $derived(!typing || (key(typing.expected) !== '' && key(typed) === key(typing.expected)));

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
	{#if typing}
		<TextField
			id="confirm-typed"
			type={typing.type ?? 'text'}
			label={typing.label}
			placeholder={typing.expected}
			bind:value={typed}
			disabled={running}
			error={left && typed && !matches ? typing.mismatch : ''}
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
