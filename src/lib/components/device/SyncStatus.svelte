<script lang="ts">
	import { db, syncEnabled, watchPending } from '#lib/data.ts';
	import { makeRoom } from '#lib/ui/motion.ts';
	import { m } from '#lib/paraglide/messages.js';

	const pending = watchPending();
	const sync = db.cloud.syncState;
	let online = $state(navigator.onLine);
	// Online it's sent in a moment: it only shows if it takes long, so as not to flicker with every expense.
	let slow = $state(false);
	const waiting = $derived(($pending ?? 0) > 0);
	$effect(() => {
		if (!waiting) return;
		const timer = setTimeout(() => (slow = true), 4000);
		return () => {
			clearTimeout(timer);
			slow = false;
		};
	});

	/** What's going on and, below, what will happen or what can be done. */
	const lines = $derived.by(() => {
		if (!syncEnabled) return [m.sync_local(), m.sync_local_text()];
		if ($sync.license && $sync.license !== 'ok')
			return [m.sync_no_seat(), m.sync_no_seat_text()];
		const n = $pending ?? 0;
		if (n > 0 && (slow || !online)) return [m.sync_unsent({ count: n }), online ? m.sync_sending() : m.sync_will_send({ count: n })];
		if (!online) return [m.sync_offline(), m.sync_offline_text()];
		if ($sync.phase === 'error') return [m.sync_failed(), m.sync_failed_text()];
		return [];
	});
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<div role="status">
	{#if lines.length}
		<div class="bar small" transition:makeRoom>
			{#each lines as line}<p>{line}</p>{/each}
		</div>
	{/if}
</div>

<style>
	.bar {
		padding: max(0.45rem, env(safe-area-inset-top)) 1rem 0.45rem;
		text-align: center;
		background: var(--notice);
		color: #231653;
	}
	p {
		margin: 0;
	}
	p:first-child {
		font-weight: 600;
	}
</style>
