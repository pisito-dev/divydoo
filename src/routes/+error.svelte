<!-- A badly copied link, or one to something that's gone. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Logo from '#lib/components/ui/Logo.svelte';
	import { m } from '#lib/paraglide/messages.js';

	const lost = $derived(page.status === 404);
</script>

<main>
	<div class="empty">
		<div class="mark"><Logo /></div>
		<h1>{lost ? m.page_missing() : m.page_failed()}</h1>
		<p>{lost ? m.page_missing_text() : m.page_failed_text()}</p>
		<a class="button primary" href={resolve('/')}>{m.go_groups()}</a>
	</div>
</main>
