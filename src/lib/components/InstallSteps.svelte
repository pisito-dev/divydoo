<!-- Al terminar de unirse desde el navegador: cómo tener la app a mano, y seguir. -->
<script lang="ts">
	import { install, isIos } from '#lib/install.svelte.ts';
	import Icon from './Icon.svelte';

	let { group, email, onnext }: { group: string; email?: string; onnext: () => void } = $props();
</script>

<h2>Tenlo a mano en el móvil</h2>
{#if isIos}
	<ol class="list">
		<li class="row"><b>1</b><span class="grow">Toca <strong>Compartir</strong></span><span class="muted"><Icon name="share" /></span></li>
		<li class="row">
			<b>2</b><span class="grow">Elige <strong>Añadir a pantalla de inicio</strong></span><span class="muted"><Icon name="plus" /></span>
		</li>
		<!-- En el iPhone, la app instalada no comparte la sesión con Safari. -->
		<li class="row">
			<b>3</b><span class="grow">Ábrela y entra con el mismo email{#if email}<span class="sub">{email}</span>{/if}</span>
		</li>
	</ol>
	<p class="small muted under">¿Ya la tenías? Ábrela desde la pantalla de inicio: {group} ya estará ahí.</p>
{:else}
	<p class="muted">Se abre como una app más y funciona sin conexión.</p>
	<button
		class="primary wide"
		onclick={async () => {
			await install.ask();
			onnext();
		}}>Instalar Divydoo</button
	>
{/if}
<button class="wide" onclick={onnext}>Seguir en el navegador</button>

<style>
	b {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: var(--tint);
		color: var(--brand);
	}
	.sub {
		overflow-wrap: anywhere;
	}
	button {
		margin-top: 0.8rem;
	}
</style>
