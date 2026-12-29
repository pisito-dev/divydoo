<script lang="ts">
	import { resolveText } from 'dexie-cloud-addon';
	import { untrack } from 'svelte';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { db } from '#lib/data.ts';
	import { computeBalances, simplifyDebts } from '#lib/balances.ts';
	import { createCatalog } from '#lib/category.ts';
	import { today } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { joining } from '#lib/invite-link.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { groupLook } from '#lib/look.ts';
	import { modal } from '#lib/modal.ts';
	import GroupHero from './GroupHero.svelte';
	import Movements from './Movements.svelte';
	import Logo from './Logo.svelte';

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
	/** Quien llega con un enlace ve antes de quién es la invitación y elige su nombre. */
	const waiting = $derived(joining.active && !joining.name);
	let values = $state<Record<string, string>>({});
	/** Si se ha pulsado el botón de la portada. Los pasos siguientes abren la ventana solos. */
	let started = $state(false);

	const copy: Record<string, { title: string; label: string; submit: string }> = {
		email: { title: 'Entra con tu email', label: 'Tu email', submit: 'Continuar' },
		otp: { title: 'Mira tu correo', label: 'Código que te hemos enviado', submit: 'Entrar' },
		'logout-confirmation': { title: '¿Cerrar sesión?', label: '', submit: 'Cerrar sesión' },
		'message-alert': { title: 'Aviso', label: '', submit: 'Aceptar' }
	};

	/** Dexie Cloud escribe en inglés. Un mensaje que no esté aquí se enseña tal cual. */
	const messages: Record<string, string> = {
		OTP_SENT: 'Enviado a {email}',
		INVALID_EMAIL: 'Ese email no es válido',
		INVALID_OTP: 'Ese código no es correcto. Prueba otra vez',
		LOGOUT_CONFIRMATION: 'Se perderán los cambios sin enviar ({numUnsyncedChanges})',
		GENERIC_ERROR: 'No se ha podido conectar. Comprueba tu conexión y prueba otra vez'
	};
	const translate = (alert: Parameters<typeof resolveText>[0]) =>
		resolveText({ ...alert, message: messages[alert.messageCode] ?? alert.message });

	// Grupo de ejemplo de la portada. Se pinta con los mismos componentes que uno de verdad,
	// así que se ve como la app y sigue pareciéndose cuando cambie.
	const group: Group = { id: 'demo', name: 'Finde en la playa', currency: 'EUR', icon: 'travel', color: 'teal', createdAt: 0 };
	const [me, other]: Person[] = [
		{ id: '1', name: 'Lucía', groupId: group.id, createdAt: 0 },
		{ id: '2', name: 'Marcos', groupId: group.id, createdAt: 1 }
	];
	const expense = (id: string, title: string, paidBy: string, each: number, createdAt: number): Expense => ({
		id,
		title,
		paidBy,
		createdAt,
		groupId: group.id,
		currency: group.currency,
		splits: { [me.id]: each, [other.id]: each },
		splitMode: 'equal',
		date: today()
	});
	const expenses = [expense('a', 'Cena en la playa', me.id, 3200, 2), expense('b', 'Gasolina', other.id, 1200, 1)];
	const balances = computeBalances([me.id, other.id], expenses, []);
	const nameOf = (id: string) => (id === me.id ? me.name : other.name);

	// Lo que Marcos debe sube hasta su valor cuando aparece la tarjeta, después de los gastos.
	const owed = balances.get(me.id) ?? 0;
	const count = new Tween(owed, { duration: 900 });
	const countUp = () =>
		untrack(() => {
			if (prefersReducedMotion.current) return;
			void count.set(100, { duration: 0 });
			void count.set(owed, { delay: 1100 });
		});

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
		void reopen().catch(() => toast.show('No se ha podido conectar. Comprueba tu conexión'));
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
		if (asking.type === 'email' || asking.type === 'otp') {
			held = asking;
			// Con el último paso, hasta que la base abre no hay app que enseñar.
			const mine = ++attempt;
			void db.open().catch(() => {}).then(() => {
				if (mine === attempt) held = undefined;
			});
		}
		(asking.onSubmit as (params: Record<string, string>) => void)(trimmed);
	}
</script>

{#if current && !waiting}
	{const type = $derived(current?.type)}
	{const text = $derived(copy[current?.type ?? ''])}
	{#if (type === 'email' || type === 'otp') && !joining.active}
		<div class="cover">
			<main>
				<header>
					<div class="brand">
						<span class="logo"><Logo /></span>
						<h1>Divydoo</h1>
					</div>
					<p class="claim">Gastos a medias,<br />cuentas claras.</p>
				</header>

				<!-- Solo para mirar: ni se toca ni lo leen los lectores de pantalla. -->
				<div class="screen" inert aria-hidden="true" {@attach countUp}>
					<GroupHero
						color={groupLook(group).color}
						summaryUrl=""
						{me}
						balance={Math.round(count.current)}
						debts={simplifyDebts(balances)}
						spent={8800}
						currency={group.currency}
						{nameOf}
					/>
					<Movements {group} {expenses} payments={[]} {me} {nameOf} catalog={createCatalog([], expenses)} />
				</div>

				<button class="primary cta" onclick={start}>Empezar</button>
			</main>
		</div>
	{/if}

	{#if current !== home && (started || joining.name || type !== 'email')}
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
				<h2 id="login-title">{joining.name && type === 'email' ? `Hola, ${joining.name}` : (text?.title ?? current.title)}</h2>
				{#if type === 'email'}
					<button type="button" class="link" aria-label="Cerrar" onclick={close}>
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
							placeholder={name === 'email' ? 'tu@email.com' : undefined}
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
						<button type="button" onclick={cancel}>Cancelar</button>
					{/if}
					<button class="primary grow" disabled={busy}>{busy ? 'Un momento…' : (text?.submit ?? 'Aceptar')}</button>
				</div>
			</form>
			{#if type === 'email'}
				<p class="small muted note">{joining.name ? 'Entra con tu email. Te llegará un código.' : 'Te llegará un código.'}</p>
			{/if}
		</dialog>
	{/if}
{/if}

<style>
	.cover {
		position: fixed;
		inset: 0;
		z-index: 10;
		overflow: auto;
		background:
			radial-gradient(28rem 20rem at 50% 0, var(--tint), transparent 100%),
			var(--bg);
	}
	main {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2.25rem;
		min-height: 100%;
		padding-block: max(1.5rem, env(safe-area-inset-top)) max(1.5rem, env(safe-area-inset-bottom));
	}
	header {
		text-align: center;
	}
	.brand {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
	}
	.logo {
		width: 4.5rem;
		animation: arrive 0.7s cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}
	h1 {
		font-size: 3.4rem;
	}
	.claim {
		font-size: 1.2rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--muted);
	}
	/* La pantalla de un grupo, desmontada en piezas sueltas. Un poco reducida para que quepa. */
	.screen {
		zoom: 0.94;
	}
	.screen :global(h2) {
		display: none;
	}
	.screen :global(section),
	.screen :global(li) {
		box-shadow: 0 16px 30px -20px #231653aa;
		animation: rise 0.5s ease-out both;
	}
	.screen :global(section) {
		animation-delay: 1.1s;
		rotate: -2deg;
		margin-block: 1rem 1.4rem;
	}
	.screen :global(ul) {
		display: grid;
		gap: 0.8rem;
		overflow: visible;
		background: none;
		border: 0;
	}
	.screen :global(li) {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		rotate: 1.8deg;
		animation-delay: 0.2s;
	}
	.screen :global(li:nth-child(2)) {
		rotate: -1.4deg;
		animation-delay: 0.6s;
	}
	/* Del ancho de su texto, no de la pantalla. */
	.cta {
		align-self: center;
		padding-inline: 2.4rem;
	}
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1rem 1.1rem 1.1rem;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--edge);
		border-radius: 22px;
	}
	dialog[open] {
		animation: rise 0.2s ease-out;
	}
	dialog::backdrop {
		background: #140e2b99;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h2 {
		margin: 0;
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
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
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
	/* En móviles bajos, que el formulario y la nota quepan sin desplazar. */
	@media (max-height: 900px) {
		main {
			gap: 1.8rem;
		}
		.claim {
			margin-bottom: 0;
			font-size: 1.05rem;
		}
	}
	@media (max-height: 760px) {
		main {
			gap: 1.2rem;
		}
		.logo {
			width: 3.2rem;
		}
		h1 {
			font-size: 2.6rem;
		}
		.screen {
			zoom: 0.8;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-40deg);
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(1rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.logo,
		.screen :global(section),
		.screen :global(li),
		dialog[open] {
			animation: none;
		}
	}
</style>
