<!-- Lo que un admin puede hacer con alguien del grupo: sale al desplegar su fila. -->
<script lang="ts">
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { invite, removePerson, renamePerson, revoke, setAdmin, syncEnabled } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { formatMoney } from '#lib/money.ts';
	import { emailErrors, hasHistory, nameProblem } from '#lib/people.ts';
	import type { roleOf } from '#lib/roles.ts';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		person: Person;
		role: ReturnType<typeof roleOf>;
		/** Tu propia fila: solo te cambias el nombre. */
		isMe: boolean;
		group: Group;
		people: Person[];
		/** Si creaste tú el grupo. */
		owner: boolean;
		balance: number;
		expenses: Expense[];
		payments: Payment[];
		onclose: () => void;
	}
	let { person, role, isMe, group, people, owner, balance, expenses, payments, onclose }: Props = $props();

	// svelte-ignore state_referenced_locally
	let name = $state(person.name);
	let email = $state('');
	let triedEmail = $state(false);
	let message = $state('');
	let removeError = $state('');

	const nameError = $derived(nameProblem(name, people, person.id));
	const emailError = $derived.by(() => {
		if (!triedEmail) return '';
		return email.trim() ? (emailErrors({ [person.id]: email }, people)[person.id] ?? '') : 'Escribe su email.';
	});
	/** A quien creó el grupo no se le puede sacar, y a un admin solo le saca quien lo creó. */
	const removable = $derived(!isMe && !role.creator && (owner || !role.admin));
	const invited = $derived(Boolean(syncEnabled && person.email && !role.entered));
	/** Si no, quien sale podría volver a entrar con el enlace. */
	const linkNote = $derived(group.inviteCode ? ' El enlace de invitación dejará de valer.' : '');

	async function rename(event: SubmitEvent) {
		event.preventDefault();
		message = '';
		if (nameError) return focusField('new-name');
		try {
			await renamePerson(person.id, name.trim());
			onclose();
		} catch (cause) {
			message = `No se ha guardado: ${reasonOf(cause)}.`;
		}
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		message = '';
		triedEmail = true;
		if (emailError) return focusField('email');
		try {
			await invite(group, person, email);
			onclose();
		} catch (cause) {
			message = `No se ha podido invitar: ${reasonOf(cause)}.`;
		}
	}

	async function toggleAdmin() {
		if (role.admin) return setAdmin(group, person, false);
		const yes = await confirmAction({
			title: `¿Hacer admin a ${person.name}?`,
			text: 'Podrá añadir, invitar y quitar gente, cambiar el grupo y archivarlo. No podrá eliminarlo ni nombrar admins.',
			action: 'Hacer admin',
			danger: false
		});
		if (yes) await setAdmin(group, person, true);
	}

	/** Para corregir un email mal escrito. Quien ya ha entrado solo sale eliminándole. */
	async function cancelInvitation() {
		const yes = await confirmAction({
			title: `¿Cancelar la invitación a ${person.name}?`,
			text: `${person.email} ya no podrá entrar. Después puedes invitarle con otro email.${linkNote}`,
			action: 'Cancelar invitación'
		});
		if (yes) await revoke(group, person);
	}

	async function remove() {
		removeError = '';
		if (balance) {
			const amount = formatMoney(Math.abs(balance), group.currency);
			const owed = balance > 0 ? `A ${person.name} le deben` : `${person.name} debe`;
			removeError = `${owed} ${amount}. Saldadlo antes de eliminar.`;
			return;
		}
		const what = hasHistory(person.id, expenses, payments)
			? 'Sus gastos se quedan, pero no saldrá en los nuevos. Puedes recuperarle cuando quieras.'
			: 'No tiene gastos ni pagos.';
		const yes = await confirmAction({
			title: `¿Eliminar a ${person.name} del grupo?`,
			text: what + (person.email ? linkNote : ''),
			action: 'Eliminar'
		});
		if (!yes) return;
		try {
			await removePerson(group, person);
			onclose();
		} catch (cause) {
			removeError = `No se ha podido eliminar: ${reasonOf(cause)}.`;
		}
	}
</script>

<form novalidate onsubmit={rename}>
	<div class="field">
		<label for="new-name">Nombre</label>
		<div class="inline">
			<input
				id="new-name"
				maxlength={MAX_PERSON_NAME}
				autocomplete="off"
				aria-invalid={Boolean(nameError)}
				aria-describedby="new-name-error"
				bind:value={name}
			/>
			<button disabled={name.trim() === person.name}>Guardar</button>
		</div>
		<FieldError id="new-name-error" text={nameError} />
	</div>
</form>
{#if removable}
	{#if syncEnabled && !person.email}
		<form novalidate onsubmit={send}>
			<div class="field">
				<label for="email">Email de {person.name}</label>
				<div class="inline">
					<input
						id="email"
						type="email"
						autocomplete="off"
						aria-invalid={Boolean(emailError)}
						aria-describedby="email-error"
						bind:value={email}
					/>
					<button class="primary">Invitar</button>
				</div>
				<FieldError id="email-error" text={emailError} />
			</div>
		</form>
	{/if}
	{#if invited}<p class="small muted sent">Le invitaste con {person.email}</p>{/if}
	{#if syncEnabled && ((owner && role.member) || invited)}
		<ul class="options">
			{#if owner && role.member}
				<li>
					<label class="row admin">
						<Icon name="shield" />
						<span class="grow">Admin<span class="sub">Gestiona el grupo</span></span>
						<!-- Se marca cuando cambian los permisos, no al pulsar: antes se pregunta. -->
						<input
							class="switch"
							type="checkbox"
							role="switch"
							checked={role.admin}
							onclick={(event) => {
								event.preventDefault();
								void toggleAdmin();
							}}
						/>
					</label>
				</li>
			{/if}
			{#if invited}
				<li>
					<button class="row" onclick={cancelInvitation}>
						<Icon name="ban" />
						<span class="grow">Cancelar invitación</span>
					</button>
				</li>
			{/if}
		</ul>
	{/if}
	<button class="link error delete" onclick={remove}>Eliminar del grupo</button>
	{#if removeError}<p class="error small removal" role="alert">{removeError}</p>{/if}
{/if}
{#if message}<p class="error small removal" role="alert">{message}</p>{/if}

<style>
	form {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
	}
	.sent {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
		overflow-wrap: anywhere;
	}
	.admin {
		font-weight: 400; /* es una etiqueta, pero va como las demás filas */
		cursor: pointer;
	}
	.admin .sub {
		font-weight: 400;
	}
	.delete {
		display: flex;
		margin: 0 auto 0.5rem;
	}
	.removal {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
		text-align: center;
	}
</style>
