<!-- The steps to install the app by hand in this browser. -->
<script lang="ts">
	import { stepsFor } from '#lib/device/install-steps.ts';
	import type { Way } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import Rich from '../ui/Rich.svelte';

	let { way, email }: { way: Way; email?: string } = $props();
	const steps = $derived(stepsFor(way));
</script>

<ol class="list">
	{#each steps as { text, hint, icon }, i (i)}
		<li class="row">
			<b>{i + 1}</b>
			<span class="grow"><Rich {text} />{#if hint}<span class="sub">{hint}</span>{/if}</span>
			{#if icon}<span class="muted"><Icon name={icon} /></span>{/if}
		</li>
	{/each}
	{#if way === 'ios'}
		<!-- On iPhone, the installed app doesn't share the session with the browser. -->
		<li class="row">
			<b>{steps.length + 1}</b><span class="grow">{m.home_screen_open()}{#if email}<span class="sub">{email}</span>{/if}</span>
		</li>
	{/if}
</ol>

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
		white-space: normal;
		overflow-wrap: anywhere;
	}
</style>
