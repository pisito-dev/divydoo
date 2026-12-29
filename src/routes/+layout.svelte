<script lang="ts">
	import '../app.css';
	// Desde el principio, para oír el aviso de instalación aunque llegue antes de abrir Ajustes.
	import '#lib/install.svelte.ts';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Login from '#lib/components/Login.svelte';
	import SyncStatus from '#lib/components/SyncStatus.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import UpdateNotice from '#lib/components/UpdateNotice.svelte';
	import { watchUpdates } from '#lib/update.svelte.ts';
	import { db, syncEnabled, upgradeOldData } from '#lib/data.ts';
	import { animateUnfold } from '#lib/unfold.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Con sincronización, la base no abre hasta saber quién eres. Antes no hay nada que enseñar,
	// y la portada se vería un instante antes del login.
	let ready = $state(false);
	// Abrir también «termina» si se cancela o falla el login: para ver la app hace falta sesión.
	const user = db.cloud.currentUser;
	const allowed = $derived(!syncEnabled || Boolean($user.isLoggedIn));

	// Al volver con el gesto del móvil, la pantalla ya viene deslizándose: no se le suma otro efecto.
	onNavigate(({ type }) => {
		document.documentElement.classList.toggle('returning', type === 'popstate');
	});

	onMount(() => {
		watchUpdates();
		db.open()
			.catch((cause) => console.warn('No se ha podido abrir la base de datos', cause))
			.finally(() => (ready = true));
		// Pide al navegador que no borre los datos por falta de espacio. Puede denegarlo.
		void navigator.storage?.persist?.();
		upgradeOldData().catch((cause) => console.warn('No se han podido actualizar datos antiguos', cause));
	});
</script>

<svelte:window onclickcapture={animateUnfold} />
<!-- Sin nadie escuchando los toques, Safari no aplica los estilos de :active. -->
<svelte:body ontouchstart={() => {}} />
<svelte:head><title>Divydoo</title></svelte:head>
<UpdateNotice />
<SyncStatus />
<!-- La del enlace se ve sin sesión: solo pregunta al servidor. -->
{#if page.route.id === '/unirse' || (ready && allowed)}
	{@render children()}
{/if}
<Toast />
<ConfirmDialog />
<!-- Sin sesión y sin nada que preguntar (al cerrarla, por ejemplo), se vuelve a la portada. -->
<Login stranded={ready && !allowed && page.route.id !== '/unirse'} />
