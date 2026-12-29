<script lang="ts">
	import { untrack } from 'svelte';
	import { resolveText } from 'dexie-cloud-addon';
	import { db } from '#lib/data.ts';
	import { joining } from '#lib/invite-link.svelte.ts';
	import { modal } from '#lib/modal.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Welcome from './Welcome.svelte';

	/** No hay sesión: aunque Dexie no esté preguntando nada, se enseña la portada. */
	let { stranded = false }: { stranded?: boolean } = $props();
	const interaction = db.cloud.userInteraction;
	type Interaction = NonNullable<typeof $interaction>;
	/**
	 * Entre un paso y el siguiente Dexie no pide nada mientras habla con el servidor. Se deja a
	 * la vista lo que había, para que no se quede la pantalla en blanco.
	 */
	let held = $state.raw<Interaction>();
	const busy = $derived(!$interaction && Boolean(held));
	/** Para que la espera de un intento cancelado no suelte lo que sujeta el siguiente. */
	let attempt = 0;
	/** La portada sin ventana, mientras Dexie vuelve a preguntar por el email. */
	const home = { type: 'email', title: '', alerts: [], fields: {} } as unknown as Interaction;
	const current = $derived($interaction ?? held ?? (stranded ? home : undefined));
	let values = $state<Record<string, string>>({});
	/** Si se ha pulsado el botón de la portada. Los pasos siguientes abren la ventana solos. */
	let started = $state(false);
	/** Quien llega con una invitación ve antes de qué es. */
	const waiting = $derived(joining.active && !joining.name && !started && (current?.type ?? 'email') === 'email');

	const copy: Record<string, { title: string; label: string; submit: string }> = $derived({
		email: { title: m.login_email_title(), label: m.login_email_label(), submit: m.login_email_submit() },
		otp: { title: m.login_code_title(), label: m.login_code_label(), submit: m.login_code_submit() },
		'logout-confirmation': { title: m.logout_title(), label: '', submit: m.logout() },
		'message-alert': { title: m.login_notice_title(), label: '', submit: m.action_accept() }
	});

	/** Dexie Cloud escribe en inglés. Un mensaje que no esté aquí se enseña tal cual. Los {datos} los pone él. */
	const messages: Record<string, string> = $derived({
		OTP_SENT: m.login_code_sent({ email: '{email}' }),
		INVALID_EMAIL: m.login_bad_email(),
		INVALID_OTP: m.login_bad_code(),
		LOGOUT_CONFIRMATION: m.logout_unsent({ count: '{numUnsyncedChanges}' }),
		GENERIC_ERROR: m.login_failed()
	});
	const translate = (alert: Parameters<typeof resolveText>[0]) =>
		resolveText({ ...alert, message: messages[alert.messageCode] ?? alert.message });

	function close() {
		started = false;
		joining.name = '';
	}

	/** Dexie solo pide el email al abrir la base: para que lo pida otra vez, se cierra y se abre. */
	async function reopen() {
		db.close({ disableAutoOpen: false });
		await db.open();
	}

	function start() {
		started = true;
		if ($interaction || held) return;
		void reopen().catch(() => toast.show(m.login_offline()));
	}

	async function cancel() {
		const asking = $interaction;
		if (!asking) return;
		if (asking.type === 'logout-confirmation') return asking.onCancel();
		attempt++;
		close();
		held = home;
		asking.onCancel();
		// Cancelar deja la base sin abrir: se abre otra vez para volver a pedir el email.
		await db.open().catch(() => {});
		await reopen().catch(() => {});
		held = undefined;
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const asking = $interaction;
		if (!asking) return;
		const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
		values = {};
		answer(asking, trimmed);
	}

	function answer(asking: Interaction, params: Record<string, string>) {
		if (asking.type === 'email' || asking.type === 'otp') {
			held = asking;
			// Con el último paso, hasta que la base abre no hay app que enseñar.
			const mine = ++attempt;
			void db.open().catch(() => {}).then(() => {
				if (mine === attempt) held = undefined;
				joining.sending = false;
			});
		}
		(asking.onSubmit as (params: Record<string, string>) => void)(params);
	}

	// La invitación del correo ya sabe el email: se manda el código sin volver a preguntarlo.
	$effect(() => {
		if (joining.email === undefined) return;
		const asking = $interaction;
		untrack(() => {
			if (!asking) return start();
			const email = joining.email;
			joining.email = undefined;
			started = true;
			if (asking.type !== 'email' || !email) return;
			joining.sending = true;
			answer(asking, { email });
			values = { email }; // para corregirlo si no vale
		});
	});
	$effect(() => {
		if ($interaction) joining.sending = false;
	});
</script>

{#if current && !waiting}
	{const type = $derived(current?.type)}
	{const text = $derived(copy[current?.type ?? ''])}
	{#if (type === 'email' || type === 'otp') && !joining.active}
		<Welcome onstart={start} />
	{/if}

	<!-- Mientras se envía, la espera se enseña en el botón de la invitación. -->
	{#if current !== home && !joining.sending && (started || joining.name || type !== 'email')}
		<dialog
			aria-labelledby="login-title"
			{@attach modal}
			oncancel={(event) => {
				// Escape solo cierra el primer paso: en los demás hay que responder.
				event.preventDefault();
				if (type === 'email') close();
			}}
		>
			<div class="top">
				<h2 id="login-title">{joining.name && type === 'email' ? m.login_hello({ name: joining.name }) : (text?.title ?? current.title)}</h2>
				{#if type === 'email'}
					<button type="button" class="link" aria-label={m.action_close()} onclick={close}>
						<span class="close" aria-hidden="true">×</span>
					</button>
				{/if}
			</div>
			{#each current.alerts.filter((a) => a.type !== 'error') as alert}
				<p class="muted" role="status">{translate(alert)}</p>
			{/each}
			<form onsubmit={submit}>
				{#each Object.keys(current.fields) as name (name)}
					<div class="field">
						<label class={{ hidden: name === 'email' }} for="login-{name}">{text?.label || name}</label>
						<!-- La ventana se abre para escribir aquí. -->
						<!-- svelte-ignore a11y_autofocus -->
						<input
							id="login-{name}"
							class={{ code: name === 'otp' }}
							type={name === 'email' ? 'email' : 'text'}
							autocomplete={name === 'email' ? 'email' : name === 'otp' ? 'one-time-code' : 'off'}
							autocapitalize="off"
							placeholder={name === 'email' ? m.login_email_placeholder() : undefined}
							required
							autofocus
							bind:value={values[name]}
						/>
					</div>
				{/each}
				{#each current.alerts.filter((a) => a.type === 'error') as alert}
					<p class="error small under" role="alert">{translate(alert)}</p>
				{/each}
				<div class="actions">
					{#if current.cancelLabel && type !== 'email'}
						<button type="button" onclick={cancel}>{m.action_cancel()}</button>
					{/if}
					<button class="primary grow" disabled={busy}>{busy ? m.action_wait() : (text?.submit ?? m.action_accept())}</button>
				</div>
			</form>
			{#if type === 'email'}
				<p class="small muted note">{joining.name ? m.login_email_hint_named() : m.login_email_hint()}</p>
			{/if}
		</dialog>
	{/if}
{/if}

<style>
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1rem 1.1rem 1.1rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h2 {
		font-size: 1.2rem;
	}
	.top button {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
	}
	.close {
		font-size: 1.6rem;
		line-height: 1;
	}
	form {
		gap: 0.6rem;
		margin-top: 0.8rem;
	}
	input {
		background: var(--bg);
	}
	.code {
		text-align: center;
		font-size: 1.4rem;
		letter-spacing: 0.25em;
	}
	.under {
		margin: -0.25rem 0 0;
	}
	.note {
		margin: 0.8rem 0 0;
		text-align: center;
		text-wrap: balance;
	}
</style>
