<script lang="ts">
	import { makeRoom } from '#lib/ui/motion.ts';
	import { update } from '#lib/device/update.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
</script>

{#if update.available}
	<div role="status" transition:makeRoom>
		<span>{m.update_available()}</span>
		<button disabled={update.applying} onclick={() => update.apply()}>{update.applying ? m.update_running() : m.update_action()}</button>
	</div>
{/if}

<style>
	div {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		padding: max(0.45rem, env(safe-area-inset-top)) 1rem 0.45rem;
		background: var(--brand);
		color: var(--on-brand);
		font-weight: 600;
	}
	button {
		min-height: 2.75rem;
		border: 0;
		background: var(--surface);
		color: var(--brand);
	}
</style>
