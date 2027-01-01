<!-- Your photo or your initial, as wide as wherever it is. -->
<script lang="ts">
	import { db, syncEnabled } from '#lib/data.ts';
	import { getMyName } from '#lib/my-name.ts';
	import Icon from './Icon.svelte';
	import Photo from './Photo.svelte';

	let { name = getMyName() }: { name?: string } = $props();
	const user = db.cloud.currentUser;
	const email = $derived(syncEnabled && $user?.isLoggedIn ? ($user.email ?? '') : '');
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
