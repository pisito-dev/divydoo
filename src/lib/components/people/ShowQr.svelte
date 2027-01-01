<!-- Button that shows the invitation link as a QR code. Whoever uses it decides what it looks like. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { renderSVG } from 'uqr';
	import type { Group } from '#lib/db.ts';
	import { shareInvite } from '#lib/people/share-invite.ts';
	import { modal } from '#lib/ui/modal.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { group, class: kind, children }: { group: Group; class: string; children: Snippet } = $props();

	/** The SVG, while the dialog is open. Drawn here: the code never leaves the phone. */
	let qr = $state('');

	const show = () =>
		shareInvite(group, 'qr', (url) => {
			qr = renderSVG(url, { border: 2 });
			return true;
		});
</script>

<button type="button" class={kind} onclick={show}>{@render children()}</button>

{#if qr}
	<dialog class="sheet" aria-labelledby="qr-title" {@attach modal} onclose={() => (qr = '')}>
		<h2 id="qr-title">{group.name}</h2>
		<p class="muted">{m.qr_text()}</p>
		<div class="code" role="img" aria-label={m.qr_label()}>{@html qr}</div>
		<button class="wide" onclick={() => (qr = '')}>{m.action_close()}</button>
	</dialog>
{/if}

<style>
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1.2rem;
		text-align: center;
	}
	h2 {
		font-size: 1.3rem;
	}
	/* Always black on white, in dark mode too: that's what cameras read best. */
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
