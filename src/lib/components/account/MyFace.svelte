<!-- Your photo or your initial, as wide as wherever it is. -->
<script lang="ts">
	import { currentUser, syncEnabled } from '#lib/data.ts';
	import { getMyName } from '#lib/people/my-name.ts';
	import Icon from '../ui/Icon.svelte';
	import Photo from '../people/Photo.svelte';

	let { name = getMyName() }: { name?: string } = $props();
	const email = $derived(syncEnabled && $currentUser?.isLoggedIn ? ($currentUser.email ?? '') : '');
	const initial = $derived([...(name.trim() || email)][0]?.toUpperCase());
</script>

<span aria-hidden="true">
	{#if initial}{initial}<Photo {email} />{:else}<Icon name="user" />{/if}
</span>

<style>
	span {
		position: relative;
		overflow: hidden;
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--tint);
		color: var(--brand);
		font-weight: 800;
	}
</style>
