<script lang="ts">
	import '../app.css';
	// Desde el principio, para oír el aviso de instalación aunque llegue antes de abrir Ajustes.
	import '#lib/install.svelte.ts';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Login from '#lib/components/Login.svelte';
	import SyncStatus from '#lib/components/SyncStatus.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { db, upgradeOldData } from '#lib/data.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Con sincronización, la base no abre hasta saber quién eres. Antes no hay nada que enseñar,
	// y la portada se vería un instante antes del login.
	let ready = $state(false);

	onMount(() => {
		db.open()
			.catch((cause) => console.warn('No se ha podido abrir la base de datos', cause))
			.finally(() => (ready = true));
		// Pide al navegador que no borre los datos por falta de espacio. Puede denegarlo.
		void navigator.storage?.persist?.();
		upgradeOldData().catch((cause) => console.warn('No se han podido actualizar datos antiguos', cause));
	});
</script>

<svelte:head><title>Divydoo</title></svelte:head>
<SyncStatus />
<!-- La del enlace se ve sin sesión: solo pregunta al servidor. -->
{#if ready || page.route.id === '/unirse'}{@render children()}{/if}
<Toast />
<ConfirmDialog />
<Login />
