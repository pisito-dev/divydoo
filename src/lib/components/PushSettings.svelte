<!-- Activar los avisos en este dispositivo, desde «Tu cuenta». -->
<script lang="ts">
	import { reasonOf } from '#lib/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { needsInstall, push } from '#lib/push.svelte.ts';

	let failure = $state('');

	async function toggle(on: boolean) {
		failure = '';
		try {
			await (on ? push.turnOn() : push.turnOff());
		} catch (cause) {
			failure = reasonOf(cause);
		}
	}
</script>

<section>
	<h3>{m.push_title()}</h3>
	{#if needsInstall}
		<p class="small muted">{m.push_install_first()}</p>
	{:else}
		<label>
			<span>{m.push_device()}<span class="small muted">{m.push_text()}</span></span>
			<input class="switch" type="checkbox" role="switch" disabled={push.busy} bind:checked={() => push.on, (on) => void toggle(on)} />
		</label>
		{#if push.on}
			<label>
				<span>{m.push_amounts()}</span>
				<input class="switch" type="checkbox" role="switch" bind:checked={() => push.showsAmounts, (show) => void push.showAmounts(show)} />
			</label>
		{/if}
		{#if failure}<p class="error small" role="alert">{failure}</p>{/if}
	{/if}
</section>

<style>
	section {
		margin-top: 1.2rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	p {
		margin: 0.3rem 0 0;
	}
	label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		min-height: 2.75rem;
		margin-top: 0.3rem;
	}
	.muted {
		display: block;
		font-weight: 400;
	}
</style>
