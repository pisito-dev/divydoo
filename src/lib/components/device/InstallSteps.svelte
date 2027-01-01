<!-- After joining from the browser: how to keep the app at hand, and carry on. -->
<script lang="ts">
	import { install, way } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import InstallGuide from './InstallGuide.svelte';

	let { group, email, onnext }: { group: string; email?: string; onnext: () => void } = $props();
</script>

<h2>{m.home_screen_title()}</h2>
<p class="muted intro">{m.home_screen_text()}</p>
{#if way && !install.available}
	<InstallGuide {way} {email} />
	{#if way === 'ios'}<p class="small muted under">{m.home_screen_have({ group })}</p>{/if}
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
