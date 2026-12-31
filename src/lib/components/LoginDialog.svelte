<!-- La ventana de uno de los pasos para entrar o salir. -->
<script module lang="ts">
	import type { DXCUserInteraction } from 'dexie-cloud-addon';

	export type Interaction = DXCUserInteraction;
</script>

<script lang="ts">
	import { resolveText } from 'dexie-cloud-addon';
	import { resolve } from '$app/paths';
	import { CONTACT } from '#lib/contact.ts';
	import { joining } from '#lib/invite-link.svelte.ts';
	import { focusField } from '#lib/focus.ts';
	import { modal } from '#lib/modal.ts';
	import { m } from '#lib/paraglide/messages.js';
	import DialogTitle from './DialogTitle.svelte';

	interface Props {
		/** Lo que pide Dexie Cloud. */
		step: Interaction;
		busy: boolean;
		/** Lo escrito en cada campo. */
		values: Record<string, string>;
		onsubmit: (event: SubmitEvent) => void;
		onclose: () => void;
		oncancel: () => void;
		/** Pide otro código para el mismo email. */
		onagain: () => void;
	}
	let { step, busy, values = $bindable(), onsubmit, onclose, oncancel, onagain }: Props = $props();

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
		// Dexie usa el mismo código para dos cosas: que el servidor no quiera o que no se llegue a él.
		GENERIC_ERROR: step.title === 'Token request failed' ? m.login_unsent({ email: CONTACT }) : m.login_failed()
	});
	const translate = (alert: Parameters<typeof resolveText>[0]) =>
		resolveText({ ...alert, message: messages[alert.messageCode] ?? alert.message });

	const type = $derived(step.type);
	/** Si el código ya debería haber llegado. */
	let late = $state(false);
	/** Cuántos se han pedido de más: con cada uno se vuelve a esperar. */
	let extra = $state(0);
	$effect(() => {
		void extra;
		if (type !== 'otp') return;
		const timer = setTimeout(() => (late = true), 30_000);
		return () => {
			clearTimeout(timer);
			late = false;
		};
	});
	function again() {
		extra++;
		onagain();
		void focusField('login-otp');
	}
	const text = $derived(copy[type]);
</script>

<dialog
	aria-labelledby="login-title"
	{@attach modal}
	oncancel={(event) => {
		// Escape solo cierra el primer paso: en los demás hay que responder.
		event.preventDefault();
		if (type === 'email') onclose();
	}}
>
	<DialogTitle
		id="login-title"
		text={joining.name && type === 'email' ? m.login_hello({ name: joining.name }) : (text?.title ?? step.title)}
		onclose={type === 'email' ? onclose : undefined}
	/>
	{#each step.alerts.filter((a) => a.type !== 'error') as alert}
		<p class="muted" role="status">{translate(alert)}</p>
	{/each}
	<form {onsubmit}>
		{#each Object.keys(step.fields) as name (name)}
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
		{#each step.alerts.filter((a) => a.type === 'error') as alert}
			<p class="error small under" role="alert">{translate(alert)}</p>
		{/each}
		<div class="actions">
			{#if step.cancelLabel && type !== 'email'}
				<button type="button" onclick={oncancel}>{m.action_cancel()}</button>
			{/if}
			<button class="primary grow" disabled={busy}>{busy ? m.action_wait() : (text?.submit ?? m.action_accept())}</button>
		</div>
	</form>
	{#if type === 'otp' && extra && !late && !busy}<p class="small muted note" role="status">{m.login_code_resent()}</p>{/if}
	{#if late}
		<div class="late small" role="status">
			<p class="muted">{m.login_code_late()}</p>
			<button type="button" class="link" onclick={again}>{m.login_code_again()}</button>
			<a href="mailto:{CONTACT}">{m.login_code_contact()}</a>
		</div>
	{/if}
	{#if type === 'email'}
		<p class="small muted note">{#if joining.name}{m.login_email_enter()}<br />{/if}{m.login_email_hint()} <a href={resolve('/privacy')}>{m.privacy()}</a></p>
	{/if}
</dialog>

<style>
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1rem 1.1rem 1.1rem;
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
	.late {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0 1rem;
		margin-top: 0.8rem;
	}
	.late p {
		flex-basis: 100%;
		margin: 0;
	}
	.note {
		margin: 0.8rem 0 0;
		text-align: center;
		text-wrap: balance;
	}
</style>
