<!-- Fila para instalar la app. Donde el navegador no sabe hacerlo solo, despliega cómo se hace. -->
<script lang="ts">
	import { install, isIos } from '#lib/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';
	import Icon from './Icon.svelte';
	import Rich from './Rich.svelte';

	let open = $state(false);
</script>

{#snippet label()}
	<span class="tile"><Icon name="download" /></span>
	<span class="grow">{m.install_title()}<span class="small muted note">{m.install_text()}</span></span>
{/snippet}

{#if install.available}
	<button class="row" onclick={() => install.ask()}>{@render label()}</button>
{:else}
	<button class="row" aria-expanded={open} onclick={() => (open = !open)}>
		{@render label()}
		<Arrow {open} />
	</button>
	{#if open}
		<div class="panel small">
			{#if isIos}
				<ol>
					<li><Rich text={m.install_ios_share()} /> <span class="muted">{m.install_ios_share_hint()}</span></li>
					<li><Rich text={m.install_ios_add()} /> <span class="muted">{m.install_ios_add_hint()}</span></li>
				</ol>
			{:else}
				<Rich text={m.install_menu()} />
			{/if}
		</div>
	{/if}
{/if}

<style>
	.note {
		display: block;
	}
	.panel {
		padding-top: 0;
	}
	ol {
		margin: 0;
		padding-left: 1.2rem;
	}
</style>
