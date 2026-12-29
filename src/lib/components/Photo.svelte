<!-- La foto de Gravatar, si la hay, encima de las iniciales. Quien la use tiene que ser relative. -->
<script lang="ts">
	import { gravatarUrl, withoutPhoto } from '#lib/gravatar.ts';
	import { emailKey } from '#lib/people.ts';

	let { email = '' }: { email?: string } = $props();

	// Aparte, para no volver a pedirla cuando cambia otra cosa de la persona.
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
		// Sin conexión no se sabe si tiene foto: se probará en la siguiente pantalla.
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
		/* Mientras carga se ven las iniciales, no el icono de imagen rota. */
		color: transparent;
	}
</style>
