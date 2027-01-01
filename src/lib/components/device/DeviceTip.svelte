<!-- On the home screen, one tip at a time: installing the app and, once installed, turning on the notifications. -->
<script lang="ts">
	import { reasonOf } from '#lib/common/errors.ts';
	import { install, installed, suggestInstall, way } from '#lib/device/install.svelte.ts';
	import { push, pushOffered } from '#lib/device/push.svelte.ts';
	import { closeTip, isTipClosed, type Tip } from '#lib/device/tips.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { modal } from '#lib/ui/modal.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import Icon from '../ui/Icon.svelte';
	import Strip from '../ui/Strip.svelte';
	import InstallGuide from './InstallGuide.svelte';

	/** `shared`: whether anyone else adds expenses. Alone, there's nothing to be notified about. */
	let { email, shared }: { email?: string; shared: boolean } = $props();

	/** Changes on closing or answering, to look again at what's saved and what the phone allows. */
	let looked = $state(0);
	let explaining = $state(false);
	const tip = $derived.by((): Tip | undefined => {
		void looked;
		// On a computer, only where it's a single click: following steps isn't worth it there.
		if (suggestInstall() || (!installed && install.available)) return isTipClosed('install') ? undefined : 'install';
		if (installed && pushOffered && email && shared && push.available && !isTipClosed('push')) return 'push';
	});

	function close(tip: Tip) {
		closeTip(tip);
		looked += 1;
	}
	async function turnOn() {
		try {
			await push.turnOn();
			if (push.on) toast.show(m.push_on());
		} catch (cause) {
			toast.show(reasonOf(cause));
		}
		looked += 1;
	}
</script>

{#if tip === 'install'}
	<Strip label={m.tip_install()} text={m.tip_install()} closeLabel={m.tip_close()} onclose={() => close('install')}>
		{#snippet mark()}<span class="icon"><Icon name="download" /></span>{/snippet}
		{#snippet action()}
			<button class="link go" onclick={() => (install.available ? void install.ask() : (explaining = true))}>{m.tip_install_action()}</button>
		{/snippet}
	</Strip>
{:else if tip === 'push'}
	<Strip label={m.push_title()} text={m.push_title()} closeLabel={m.tip_close()} onclose={() => close('push')}>
		{#snippet mark()}<span class="icon"><Icon name="bell" /></span>{/snippet}
		{#snippet action()}<button class="link go" disabled={push.busy} onclick={turnOn}>{m.tip_push_action()}</button>{/snippet}
	</Strip>
{/if}

{#if explaining && way}
	<dialog class="sheet" aria-labelledby="install-title" {@attach modal} onclose={() => (explaining = false)}>
		<h2 id="install-title">{m.home_screen_title()}</h2>
		<p class="muted">{m.home_screen_text()}</p>
		<InstallGuide {way} {email} />
		<button class="wide" onclick={() => (explaining = false)}>{m.action_close()}</button>
	</dialog>
{/if}

<style>
	.icon {
		display: flex;
		color: var(--brand);
	}
	.icon :global(svg) {
		width: 1.3rem;
		height: 1.3rem;
	}
	h2 {
		margin: 0;
		font-size: 1.35rem;
	}
	p {
		margin: 0.4rem 0 0.9rem;
	}
	.wide {
		margin-top: 0.9rem;
	}
</style>
