<script lang="ts">
	import { db, syncEnabled, watchPending } from '#lib/data.ts';

	const pending = watchPending();
	const sync = db.cloud.syncState;
	let online = $state(navigator.onLine);
	// Con conexión se envía en un momento: solo avisa si tarda, para no parpadear en cada gasto.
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

	const text = $derived.by(() => {
		if (!syncEnabled) return 'Modo local: los datos solo están en este dispositivo';
		if ($sync.license && $sync.license !== 'ok')
			return 'Tu usuario no tiene plaza activa: nada se sincroniza. Avisa a quien administra la app';
		const n = $pending ?? 0;
		if (n > 0 && (slow || !online)) {
			const what = n === 1 ? '1 cambio sin enviar' : `${n} cambios sin enviar`;
			return online ? `${what}. Enviando…` : `${what}. ${n === 1 ? 'Se enviará' : 'Se enviarán'} al volver la conexión`;
		}
		if (!online) return 'Sin conexión. Puedes seguir apuntando gastos';
		if ($sync.phase === 'error') return 'No se puede sincronizar ahora. Se reintentará';
		return '';
	});
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<div role="status">
	{#if text}<p class="small">{text}</p>{/if}
</div>

<style>
	p {
		margin: 0;
		padding: max(0.45rem, env(safe-area-inset-top)) 1rem 0.45rem;
		text-align: center;
		background: var(--notice);
		color: #231653;
		font-weight: 600;
	}
</style>
