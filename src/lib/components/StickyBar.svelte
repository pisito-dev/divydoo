<!-- Va justo debajo del título. Al bajar y dejar de verse, una barra fina arriba lo recuerda, con la flecha de volver. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Look } from '#lib/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		title: string;
		look: Look;
		/** A dónde vuelve la flecha, y cómo se llama. */
		href: string;
		place: string;
		/** El botón del final. */
		action?: Snippet;
	}
	let { title, look, href, place, action }: Props = $props();

	let passed = $state(false);
	const watch: Attachment = (mark) => {
		const observer = new IntersectionObserver(([entry]) => {
			passed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
		});
		observer.observe(mark);
		return () => observer.disconnect();
	};
</script>

<div {@attach watch}></div>
{#if passed}
	<div class="sticky-bar" transition:fly={{ y: '-100%', duration: prefersReducedMotion.current ? 0 : 180 }}>
		<div class="inside">
			<a {href} aria-label={m.back_to({ place })}><Icon name="chevron-left" /></a>
			<CategoryTile category={look} />
			<strong>{title}</strong>
			{@render action?.()}
		</div>
	</div>
{/if}

<style>
	.sticky-bar {
		position: fixed;
		inset: 0 0 auto;
		z-index: 4;
		padding: env(safe-area-inset-top) 1rem 0;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 96%, transparent);
		backdrop-filter: blur(12px);
	}
	.inside {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		max-width: 34rem;
		min-height: 3rem;
		margin: 0 auto;
	}
	a {
		display: grid;
		place-items: center;
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin-left: -0.85rem; /* la flecha queda a la altura de la de la pantalla */
		margin-right: -0.5rem;
	}
	.inside > :global(.tile) {
		flex: none;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 9px;
	}
	.inside > :global(.tile svg) {
		width: 1.1rem;
		height: 1.1rem;
	}
	strong {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 1.1rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.inside > :global(button) {
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin-right: -0.4rem;
	}
	/* Al pasar de un botón a otro con el teclado, que no se quede ninguno debajo. */
	:global(html:has(.sticky-bar)) {
		scroll-padding-top: 4rem;
	}
</style>
