<script lang="ts">
	import '../app.css';
	// Desde el principio, para oír el aviso de instalación aunque llegue antes de abrir Ajustes.
	import { installed } from '#lib/install.svelte.ts';
	import { onMount, untrack } from 'svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Login from '#lib/components/Login.svelte';
	import SyncStatus from '#lib/components/SyncStatus.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import UpdateNotice from '#lib/components/UpdateNotice.svelte';
	import { watchUpdates } from '#lib/update.svelte.ts';
	import { db, syncEnabled, upgradeOldData } from '#lib/data.ts';
	import { push, pushOffered } from '#lib/push.svelte.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { changeScreen, reveal } from '#lib/screens.ts';
	import { animateUnfold } from '#lib/unfold.ts';
	import { countVisit } from '#lib/visits.ts';
	import { track } from '#lib/events.ts';
	import { watchFailures } from '#lib/failures.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Con sincronización, la base no abre hasta saber quién eres. Antes no hay nada que enseñar,
	// y la portada se vería un instante antes del login.
	let ready = $state(false);
	// Abrir también «termina» si se cancela o falla el login: para ver la app hace falta sesión.
	const user = db.cloud.currentUser;
	const allowed = $derived(!syncEnabled || Boolean($user.isLoggedIn));

	const asking = db.cloud.userInteraction;
	// El logo de app.html se quita cuando ya hay algo que enseñar.
	$effect(() => {
		if (ready || inviting || reading || $asking) untrack(reveal);
	});
	const inviting = $derived(page.route.id === '/join' || page.route.id === '/invitation');
	const reading = $derived(page.route.id === '/privacy');

	onNavigate(changeScreen);
	afterNavigate(({ to }) => countVisit(to?.route.id));

	// Al entrar y al cambiar de idioma.
	$effect(() => {
		getLocale();
		if (pushOffered && ready && allowed) untrack(() => void push.refresh().catch(() => {}));
	});
	// Al tocar un aviso con la app ya abierta (src/service-worker).
	onMount(() => {
		const listen = ({ data }: MessageEvent) => {
			if (typeof data?.open === 'string' && data.open.startsWith('/groups/')) void goto(data.open);
		};
		navigator.serviceWorker?.addEventListener('message', listen);
		return () => navigator.serviceWorker?.removeEventListener('message', listen);
	});

	onMount(() => {
		document.documentElement.lang = getLocale(); // para el lector de pantalla y el corrector
		watchFailures();
		if (installed) track('app-opened');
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
<!-- Las de invitación se ven sin sesión, porque cuentan de qué es antes de pedir el email. La de privacidad, también. -->
{#if inviting || reading || (ready && allowed)}
	{@render children()}
{/if}
<Toast />
<ConfirmDialog />
<!-- Sin sesión y sin nada que preguntar (al cerrarla, por ejemplo), se vuelve a la portada. -->
{#if !reading}<Login stranded={ready && !allowed && !inviting} />{/if}
