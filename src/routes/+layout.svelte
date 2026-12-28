<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import Login from '#lib/components/Login.svelte';
	import SyncStatus from '#lib/components/SyncStatus.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		// Pide al navegador que no borre los datos por falta de espacio. Puede denegarlo.
		void navigator.storage?.persist?.();
	});
</script>

<svelte:head><title>Divydoo</title></svelte:head>
<SyncStatus />
{@render children()}
<Toast />
<Login />
