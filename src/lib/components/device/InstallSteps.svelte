<!-- After joining from the browser: how to keep the app at hand, and carry on. -->
<script lang="ts">
	import { install, isIos } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import Rich from '../ui/Rich.svelte';

	let { group, email, onnext }: { group: string; email?: string; onnext: () => void } = $props();
</script>

<h2>{m.home_screen_title()}</h2>
<p class="muted intro">{m.home_screen_text()}</p>
{#if isIos}
	<ol class="list">
		<li class="row"><b>1</b><span class="grow"><Rich text={m.home_screen_share()} /><span class="sub">{m.install_ios_share_hint()}</span></span><span class="muted"><Icon name="share" /></span></li>
		<li class="row">
			<b>2</b><span class="grow"><Rich text={m.home_screen_add()} /><span class="sub">{m.install_ios_add_hint()}</span></span><span class="muted"><Icon name="plus" /></span>
		</li>
		<!-- On iPhone, the installed app doesn't share the session with Safari. -->
		<li class="row">
			<b>3</b><span class="grow">{m.home_screen_open()}{#if email}<span class="sub">{email}</span>{/if}</span>
		</li>
	</ol>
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
