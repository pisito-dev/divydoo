<!-- Row to install the app. Where the browser can't do it by itself, it unfolds how to. -->
<script lang="ts">
	import { install, isIos } from '#lib/device/install.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import Rich from '../ui/Rich.svelte';
	import UnfoldRow from '../ui/UnfoldRow.svelte';
</script>

{#if install.available}
	<button class="row" onclick={() => install.ask()}>
		<span class="tile"><Icon name="download" /></span>
		<span class="grow">{m.install_title()}<span class="small muted note">{m.install_text()}</span></span>
	</button>
{:else}
	<UnfoldRow icon="download" label={m.install_title()} note={m.install_text()}>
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
	</UnfoldRow>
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
