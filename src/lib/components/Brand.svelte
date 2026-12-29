<!-- El logo y el nombre, arriba de las páginas a las que se llega con una invitación. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import Logo from './Logo.svelte';
</script>

<a href={resolve('/')}><span><Logo /></span>Divydoo</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		color: inherit;
		font-size: 1.25rem;
		font-weight: 800;
		text-decoration: none;
	}
	span {
		width: 1.9rem;
	}
</style>
