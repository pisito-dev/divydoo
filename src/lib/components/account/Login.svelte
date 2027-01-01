<!-- Getting into the app: the welcome screen and the steps Dexie Cloud asks for. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { db } from '#lib/data.ts';
	import { joining } from '#lib/people/invite-link.svelte.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import LoginDialog, { type Interaction } from './LoginDialog.svelte';
	import Welcome from '../welcome/Welcome.svelte';

	/** There's no session: even if Dexie isn't asking for anything, the welcome screen shows. */
	let { stranded = false }: { stranded?: boolean } = $props();
	const interaction = db.cloud.userInteraction;
	/**
	 * Between one step and the next, Dexie asks for nothing while it talks to the server. What was there stays in
	 * sight, so that the screen doesn't go blank.
	 */
	let held = $state.raw<Interaction>();
	/** The email that needs another code, as soon as Dexie asks for it again. */
	let resending = $state('');
	const busy = $derived((!$interaction || Boolean(resending)) && Boolean(held));
	/** So that the wait of a cancelled attempt doesn't let go of what the next one holds. */
	let attempt = 0;
	/** The welcome screen without a dialog, while Dexie asks for the email again. */
	const home = { type: 'email', title: '', alerts: [], fields: {} } as unknown as Interaction;
	// Meanwhile the code step stays in sight, and not the email one.
	const current = $derived((resending ? held : $interaction) ?? held ?? (stranded ? home : undefined));
	let values = $state<Record<string, string>>({});
	/** Whether the welcome screen's button was pressed. The following steps open the dialog by themselves. */
	let started = $state(false);
	/** Whoever arrives with an invitation first sees what it's about. */
	const waiting = $derived(joining.active && !joining.name && !started && (current?.type ?? 'email') === 'email');

	function close() {
		started = false;
		joining.name = '';
	}

	/** Dexie only asks for the email when the database opens: to make it ask again, it's closed and reopened. */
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
		// Cancelling leaves the database closed: it's opened again so that it asks for the email.
		await db.open().catch(() => {});
		await reopen().catch(() => {});
		held = undefined;
	}

	/** Dexie can't send another one: it's cancelled and started over with the same email. */
	async function again() {
		const asking = $interaction;
		const email = asking?.type === 'otp' && asking.alerts.map((alert) => alert.messageParams.email).find(Boolean);
		if (!asking || !email) return;
		attempt++;
		values = {};
		held = asking;
		resending = email;
		asking.onCancel();
		await db.open().catch(() => {});
		await reopen().catch(() => {});
	}
	$effect(() => {
		const asking = $interaction;
		if (!resending || asking?.type !== 'email') return;
		untrack(() => {
			const [step, email] = [held, resending];
			resending = '';
			answer(asking, { email });
			held = step;
		});
	});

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
			// After the last step, there's no app to show until the database opens.
			const mine = ++attempt;
			void db.open().catch(() => {}).then(() => {
				if (mine === attempt) held = undefined;
				joining.sending = false;
			});
		}
		(asking.onSubmit as (params: Record<string, string>) => void)(params);
	}

	// The emailed invitation already knows the address: the code is sent without asking for it again.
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
			values = { email }; // to correct it if it isn't valid
		});
	});
	$effect(() => {
		if ($interaction) joining.sending = false;
	});
</script>

{#if current && !waiting}
	{const type = $derived(current?.type)}
	{#if (type === 'email' || type === 'otp') && !joining.active}
		<Welcome onstart={start} />
	{/if}

	<!-- While sending, the wait shows on the invitation's button. -->
	{#if current !== home && !joining.sending && (started || joining.name || type !== 'email')}
		<LoginDialog step={current} {busy} bind:values onsubmit={submit} onclose={close} oncancel={cancel} onagain={again} />
	{/if}
{/if}
