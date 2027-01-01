<script lang="ts">
	import { float } from '#lib/ui/motion.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
</script>

<div class="region" role="status">
	{#if toast.current}
		<div class="toast" transition:float>
			<span class="grow">{toast.current.text}</span>
			{#if toast.current.undo}<button onclick={toast.undo}>{m.action_undo()}</button>{/if}
		</div>
	{/if}
</div>

<style>
	.region {
		position: fixed;
		z-index: 5;
		inset: auto 1rem calc(5.2rem + env(safe-area-inset-bottom));
		pointer-events: none;
	}
	.toast {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		max-width: 32rem;
		margin: 0 auto;
		min-height: 3.4rem;
		padding: 0.4rem 0.5rem 0.4rem 1rem;
		border-radius: var(--radius);
		background: var(--ink);
		color: var(--bg);
		box-shadow: 0 6px 24px rgb(20 14 43 / 0.3);
	}
	button {
		background: none;
		border: 0;
		color: light-dark(#7ce8bd, #5b36d6);
	}
</style>
