<script lang="ts">
	import { resolveText } from 'dexie-cloud-addon';
	import { db } from '#lib/data.ts';

	const interaction = db.cloud.userInteraction;
	let values = $state<Record<string, string>>({});

	const copy: Record<string, { title: string; label: string; submit: string }> = {
		email: { title: 'Entra con tu email', label: 'Tu email', submit: 'Enviarme un código' },
		otp: { title: 'Mira tu correo', label: 'Código que te hemos enviado', submit: 'Entrar' },
		'logout-confirmation': { title: '¿Cerrar sesión?', label: '', submit: 'Cerrar sesión' }
	};

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const current = $interaction;
		if (!current) return;
		const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
		values = {};
		(current.onSubmit as (params: Record<string, string>) => void)(trimmed);
	}
</script>

{#if $interaction}
	{const text = $derived(copy[$interaction?.type ?? ''])}
	<div class="cover">
		<main>
			<h1>{text?.title ?? $interaction.title}</h1>
			{#if $interaction.type === 'email'}
				<p class="muted">Necesitas conexión para entrar. Después podrás usar la app también sin ella.</p>
			{/if}
			{#each $interaction.alerts.filter((a) => a.type !== 'error') as alert}
				<p class="muted" role="status">{resolveText(alert)}</p>
			{/each}
			<form onsubmit={submit}>
				{#each Object.keys($interaction.fields) as name (name)}
					<div class="field">
						<label for="login-{name}">{text?.label || name}</label>
						<input
							id="login-{name}"
							type={name === 'email' ? 'email' : 'text'}
							autocomplete={name === 'email' ? 'email' : name === 'otp' ? 'one-time-code' : 'off'}
							autocapitalize="off"
							required
							bind:value={values[name]}
						/>
					</div>
				{/each}
				{#each $interaction.alerts.filter((a) => a.type === 'error') as alert}
					<p class="error small under" role="alert">{resolveText(alert)}</p>
				{/each}
				<div class="actions">
					<button class="primary">{text?.submit ?? 'Aceptar'}</button>
					{#if $interaction.cancelLabel && $interaction.type !== 'email'}
						<button type="button" onclick={() => $interaction?.onCancel()}>Cancelar</button>
					{/if}
				</div>
			</form>
		</main>
	</div>
{/if}

<style>
	.cover {
		position: fixed;
		inset: 0;
		z-index: 10;
		overflow: auto;
		background: var(--bg);
	}
	main {
		padding-top: 18vh;
	}
	.under {
		margin: -0.85rem 0 0;
	}
</style>
