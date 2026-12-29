<!-- Al terminar de unirse desde el navegador: cómo tener la app a mano, y seguir. -->
<script lang="ts">
	import { install, isIos } from '#lib/install.svelte.ts';
	import Icon from './Icon.svelte';

	let { group, email, onnext }: { group: string; email?: string; onnext: () => void } = $props();
</script>

<h2>Ponlo en tu pantalla de inicio</h2>
<p class="muted intro">Se abre como una app más, y puedes apuntar gastos sin conexión.</p>
{#if isIos}
	<ol class="list">
		<li class="row"><b>1</b><span class="grow">Toca <strong>Compartir</strong></span><span class="muted"><Icon name="share" /></span></li>
		<li class="row">
			<b>2</b><span class="grow">Elige <strong>Añadir a pantalla de inicio</strong></span><span class="muted"><Icon name="plus" /></span>
		</li>
		<!-- En el iPhone, la app instalada no comparte la sesión con Safari. -->
		<li class="row">
			<b>3</b><span class="grow">Ábrela y entra con tu email{#if email}<span class="sub">{email}</span>{/if}</span>
		</li>
	</ol>
	<p class="small muted under">¿Ya tienes la app? Ábrela: {group} ya está ahí.</p>
{:else}
	<button
		class="primary wide"
		onclick={async () => {
			await install.ask();
			onnext();
		}}>Instalar Divydoo</button
	>
{/if}
<button class="wide" onclick={onnext}>Ahora no, ir al grupo</button>

<style>
	.intro {
		margin: -0.3rem 0 0.8rem;
	}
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
