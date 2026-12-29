<!-- Un enlace mal copiado, o de algo que ya no está. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	const lost = $derived(page.status === 404);
</script>

<main>
	<div class="empty">
		<div class="mark"><Logo /></div>
		<h1>{lost ? 'Esta página no existe' : 'Algo ha fallado'}</h1>
		<p>{lost ? 'Puede que el enlace esté incompleto.' : 'Prueba otra vez en un momento.'}</p>
		<a class="button primary" href={resolve('/')}>Ir a mis grupos</a>
	</div>
</main>
