<!-- Botón que enseña el enlace de invitación como QR. Lo que se ve lo pone quien lo usa. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { renderSVG } from 'uqr';
	import { createInviteCode } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { inviteUrl } from '#lib/invite-link.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { modal } from '#lib/modal.ts';

	let { group, class: kind, children }: { group: Group; class: string; children: Snippet } = $props();

	/** El SVG, mientras la ventana está abierta. Se dibuja aquí: el código no sale del móvil. */
	let qr = $state('');

	async function show() {
		// Sin conexión, el enlace no funcionaría hasta que este móvil enviara el código.
		if (!navigator.onLine) return toast.show('Necesitas conexión para invitar con QR');
		try {
			qr = renderSVG(inviteUrl(group.id, await createInviteCode(group)), { border: 2 });
		} catch {
			toast.show('No se ha podido crear el QR');
		}
	}
</script>

<button type="button" class={kind} onclick={show}>{@render children()}</button>

{#if qr}
	<dialog aria-labelledby="qr-title" {@attach modal} onclose={() => (qr = '')}>
		<h2 id="qr-title">{group.name}</h2>
		<p class="muted">Que lo escaneen con la cámara.</p>
		<div class="code" role="img" aria-label="Código QR para entrar en el grupo">{@html qr}</div>
		<button class="wide" onclick={() => (qr = '')}>Cerrar</button>
	</dialog>
{/if}

<style>
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1.2rem;
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--surface);
		color: var(--ink);
		text-align: center;
	}
	dialog::backdrop {
		background: rgb(20 14 43 / 0.55);
	}
	h2 {
		margin: 0;
		color: var(--ink);
		font-size: 1.3rem;
		overflow-wrap: anywhere;
	}
	/* Siempre negro sobre blanco, también en oscuro: es como mejor lo leen las cámaras. */
	.code {
		margin: 0.8rem 0 1rem;
		overflow: hidden;
		border-radius: var(--radius);
		background: #fff;
	}
	.code :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
