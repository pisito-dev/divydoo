<!-- A dialog's title and, if it can simply be closed, its cross. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		/** The one in the dialog's `aria-labelledby`. */
		id: string;
		text: string;
		/** A larger title that takes the focus: if it went to the search field, the keyboard would cover the list. */
		list?: boolean;
		onclose?: () => void;
	}
	let { id, text, list = false, onclose }: Props = $props();
</script>

<div>
	<!-- svelte-ignore a11y_autofocus, a11y_no_noninteractive_tabindex -->
	<h2 {id} class={{ large: list }} tabindex={list ? -1 : undefined} autofocus={list}>{text}</h2>
	{#if onclose}
		<button type="button" class="link" aria-label={m.action_close()} onclick={onclose}><span aria-hidden="true">×</span></button>
	{/if}
</div>

<style>
	div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h2 {
		font-size: 1.2rem;
	}
	.large {
		font-size: 1.35rem;
		outline: none;
	}
	button {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		font-size: 1.6rem;
		line-height: 1;
	}
</style>
