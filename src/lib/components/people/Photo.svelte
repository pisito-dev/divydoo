<!-- The Gravatar photo, if there is one, on top of the initials. Whatever uses it has to be relative. -->
<script lang="ts">
	import { gravatarUrl, withoutPhoto } from '#lib/people/gravatar.ts';
	import { emailKey } from '#lib/people/people.ts';

	let { email = '' }: { email?: string } = $props();

	// Apart, so as not to request it again when something else about the person changes.
	const key = $derived(emailKey(email));
	let url = $state('');
	$effect(() => {
		url = '';
		if (!key) return;
		let current = true;
		void gravatarUrl(key).then((found) => {
			if (current && !withoutPhoto.has(found)) url = found;
		});
		return () => (current = false);
	});
	function failed() {
		// Offline there's no knowing whether they have a photo: it's tried again on the next screen.
		if (navigator.onLine) withoutPhoto.add(url);
		url = '';
	}
</script>

{#if url}<img src={url} alt="" referrerpolicy="no-referrer" onerror={failed} />{/if}

<style>
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		/* While it loads the initials show, not the broken image icon. */
		color: transparent;
	}
</style>
