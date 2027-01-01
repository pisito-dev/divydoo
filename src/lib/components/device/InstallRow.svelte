<!-- Row to install the app. Where the browser can't do it by itself, it unfolds how to. -->
<script lang="ts">
	import { stepsFor } from '#lib/device/install-steps.ts';
	import { install, type Way } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import Rich from '../ui/Rich.svelte';
	import UnfoldRow from '../ui/UnfoldRow.svelte';

	let { way }: { way: Way } = $props();
	const steps = $derived(stepsFor(way));
</script>

{#if install.available}
	<button class="row" onclick={() => install.ask()}>
		<span class="tile"><Icon name="download" /></span>
		<span class="grow">{m.install_title()}<span class="small muted note">{m.install_text()}</span></span>
	</button>
{:else}
	<UnfoldRow icon="download" label={m.install_title()} note={m.install_text()}>
		<div class="panel small">
			<svelte:element this={steps.length > 1 ? 'ol' : 'ul'}>
				{#each steps as { text, hint }, i (i)}<li><Rich {text} />{#if hint} <span class="muted">{hint}</span>{/if}</li>{/each}
			</svelte:element>
		</div>
	</UnfoldRow>
{/if}

<style>
	.note {
		display: block;
	}
	.panel {
		padding-top: 0;
	}
	ol,
	ul {
		margin: 0;
		padding-left: 1.2rem;
	}
	ul {
		padding: 0;
		list-style: none;
	}
	/* The hint is another sentence. */
	.muted {
		display: block;
	}
</style>
