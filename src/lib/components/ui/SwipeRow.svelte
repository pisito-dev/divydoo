<!-- Swiping the row left reveals the delete button, like in native apps. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { isZoomed } from '#lib/device/zoom.ts';

	/** Without `ondelete`, the row doesn't move. */
	let { ondelete, children }: { ondelete?: () => unknown; children: Snippet } = $props();

	/** The width of the button that shows. */
	const WIDTH = 104;

	let start: { x: number; y: number; from: number; open: boolean } | undefined;
	let offset = $state(0);
	let dragging = $state(false);
	/** Neither a drag nor the tap that closes the row should open it. */
	let swiped = false;

	const close = () => (offset = 0);

	function down(event: PointerEvent) {
		// A second finger is a pinch, and in an enlarged page dragging moves around it.
		if (!event.isPrimary) return end();
		swiped = false;
		if (!ondelete || event.pointerType === 'mouse' || isZoomed()) return;
		if ((event.target as HTMLElement).closest('.delete')) return;
		start = { x: event.clientX, y: event.clientY, from: offset, open: offset < 0 };
	}

	function move(event: PointerEvent) {
		if (!start) return;
		const x = event.clientX - start.x;
		if (!dragging) {
			const y = Math.abs(event.clientY - start.y);
			if (Math.abs(x) < 10 || Math.abs(x) < y || (x > 0 && !start.open)) return;
			dragging = swiped = true;
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		}
		offset = Math.max(-WIDTH, Math.min(0, start.from + x));
	}

	function end() {
		if (dragging) offset = offset < -WIDTH / 2 ? -WIDTH : 0;
		start = undefined;
		dragging = false;
	}

	function click(event: MouseEvent) {
		if ((event.target as HTMLElement).closest('.delete')) return;
		if (!swiped && !offset) return;
		event.preventDefault();
		event.stopPropagation();
		if (!swiped) close();
	}

	function remove() {
		close();
		void ondelete?.();
	}

	/** Tapping elsewhere closes the row: only one is open at a time. */
	function outside(event: PointerEvent) {
		if (offset && !row?.contains(event.target as Node)) close();
	}
	let row = $state<HTMLElement>();
</script>

<!-- The gesture is a shortcut: with a keyboard or a screen reader, it's deleted by opening the row. -->
<svelte:window onpointerdown={outside} />
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
	bind:this={row}
	class={['swipe', { active: ondelete && !isZoomed() }]}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={end}
	onpointercancel={end}
	onclickcapture={click}
>
	{#if offset || dragging}
		<button class="delete" style:width="{WIDTH}px" onclick={remove}>{m.action_delete()}</button>
	{/if}
	<div class={['over', { dragging }]} style:translate="{offset}px">{@render children()}</div>
</div>

<style>
	.swipe {
		position: relative;
		overflow: hidden;
	}
	.active {
		touch-action: pan-y pinch-zoom; /* vertical scrolling and zoom still belong to the browser */
	}
	.delete {
		position: absolute;
		inset: 0 0 0 auto;
		border: 0;
		border-radius: 0;
		background: light-dark(#b92546, #ff8fa5);
		color: light-dark(#ffffff, #140e2b);
	}
	.over {
		position: relative;
		background: var(--surface);
		transition: translate 0.2s ease-out;
	}
	.over.dragging {
		transition: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.over {
			transition: none;
		}
	}
</style>
