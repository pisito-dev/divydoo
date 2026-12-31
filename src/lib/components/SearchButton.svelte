<!-- La lupa que abre el buscador de un grupo, o el de uno de sus años. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { focusField, openKeyboard } from '#lib/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';
	import { clearSearch, SEARCH_FIELD } from './Search.svelte';

	/** `href`: la pantalla en la que se busca. */
	let { groupId, href }: { groupId: string; href: string } = $props();

	async function open(event: MouseEvent) {
		clearSearch(groupId);
		openKeyboard(event, 'search', m.search_short());
		await goto(`${href}?search`, { reset: false });
		scrollTo(0, 0); // desde la barra fija se llega a media lista
		await focusField(SEARCH_FIELD);
	}
</script>

<button class="link" aria-label={m.search_open()} onclick={open}><Icon name="search" /></button>
