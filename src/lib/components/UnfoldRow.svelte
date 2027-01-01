<!-- Row with its icon that, when tapped, unfolds something below. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { AnyIcon } from '#lib/ui/icons.ts';
	import Arrow from './Arrow.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		icon: AnyIcon;
		label: string;
		/** A second, smaller line. */
		note?: string;
		open?: boolean;
		children: Snippet;
	}
	let { icon, label, note, open = $bindable(false), children }: Props = $props();
</script>

<button class="row" aria-expanded={open} onclick={() => (open = !open)}>
	<span class="tile"><Icon name={icon} /></span>
	<span class="grow">{label}{#if note}<span class="small muted note">{note}</span>{/if}</span>
	<Arrow {open} />
</button>
{#if open}{@render children()}{/if}

<style>
	.note {
		display: block;
	}
</style>
