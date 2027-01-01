<!-- A one-line reminder with something to do about it, that can be closed. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { makeRoom } from '#lib/ui/motion.ts';

	interface Props {
		/** For screen readers. */
		label: string;
		text: string;
		/** What goes before the text: an icon or some faces. */
		mark: Snippet;
		/** The link or button. */
		action: Snippet;
		closeLabel: string;
		onclose: () => void;
	}
	let { label, text, mark, action, closeLabel, onclose }: Props = $props();
</script>

<section aria-label={label} transition:makeRoom>
	{@render mark()}
	<span class="grow cut">{text}</span>
	{@render action()}
	<button class="link close" aria-label={closeLabel} onclick={onclose}>×</button>
</section>

<style>
	section {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 1rem;
		padding: 0.2rem 0.2rem 0.2rem 0.82rem;
		border-radius: var(--radius);
		background: var(--tint);
		font-size: 0.95rem;
	}
	section > :global(.go) {
		padding: 0.6rem 0.2rem;
		text-decoration: none;
	}
	.close {
		min-width: 2.75rem;
		min-height: 2.75rem;
		color: var(--muted);
		font-size: 1.5rem;
		line-height: 1;
	}
</style>
