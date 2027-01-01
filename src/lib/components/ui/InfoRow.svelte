<!-- A row that only tells something: an icon, a text and, below, a detail. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { AnyIcon } from '#lib/ui/icons.ts';
	import Icon from './Icon.svelte';

	let { icon, text, children }: { icon: AnyIcon; text?: string; children: Snippet } = $props();
</script>

<li class="row">
	<span class="tile"><Icon name={icon} /></span>
	<span class="grow">{@render children()}{#if text}<span class="sub">{text}</span>{/if}</span>
</li>
