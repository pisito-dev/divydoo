<!-- The magnifier that opens the search of a group, or of one of its past years. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { focusField, openKeyboard } from '#lib/ui/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import { clearSearch, SEARCH_FIELD } from './Search.svelte';

	/** `href`: the screen being searched. */
	let { groupId, href }: { groupId: string; href: string } = $props();

	async function open(event: MouseEvent) {
		clearSearch(groupId);
		openKeyboard(event, 'search', m.search_short());
		await goto(`${href}?search`, { reset: false });
		scrollTo(0, 0); // coming from the sticky bar, the list is halfway down
		await focusField(SEARCH_FIELD);
	}
</script>

<button class="link" aria-label={m.search_open()} onclick={open}><Icon name="search" /></button>
