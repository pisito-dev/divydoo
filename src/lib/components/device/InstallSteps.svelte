<!-- After joining from the browser: how to keep the app at hand, and carry on. -->
<script lang="ts">
	import { install, isIos } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import IosSteps from './IosSteps.svelte';

	let { group, email, onnext }: { group: string; email?: string; onnext: () => void } = $props();
</script>

<h2>{m.home_screen_title()}</h2>
<p class="muted intro">{m.home_screen_text()}</p>
{#if isIos}
	<IosSteps {email} />
	<p class="small muted under">{m.home_screen_have({ group })}</p>
{:else}
	<button
		class="primary wide"
		onclick={async () => {
			await install.ask();
			onnext();
		}}>{m.home_screen_install()}</button
	>
{/if}
<button class="wide" onclick={onnext}>{m.home_screen_later()}</button>

<style>
	.intro {
		margin: -0.3rem 0 0.8rem;
	}
	button {
		margin-top: 0.8rem;
	}
</style>
