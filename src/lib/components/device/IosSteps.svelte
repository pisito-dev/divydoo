<!-- How to put the app on an iPhone's home screen, which can only be done by hand. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import Rich from '../ui/Rich.svelte';

	let { email }: { email?: string } = $props();
</script>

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
