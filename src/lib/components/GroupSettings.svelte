<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Paid } from '#lib/balances.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { currencyOf } from '#lib/currencies.ts';
	import { deleteGroup, leaveGroup, renameGroup, setArchived, setCurrency, setGroupLook } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { focusField } from '#lib/focus.ts';
	import { groupLook } from '#lib/look.ts';
	import { formatMoney } from '#lib/money.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import CategoryTile from './CategoryTile.svelte';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';
	import LookPicker from './LookPicker.svelte';
	import ShareAccounts from './ShareAccounts.svelte';

	interface Props {
		group: Group;
		admin: boolean;
		/** Quien creó el grupo. */
		owner: boolean;
		me?: Person;
		/** Tu saldo en el grupo. */
		balance: number;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, admin, owner, me, balance, expenses, payments, debts, nameOf }: Props = $props();

	let renaming = $state(false);
	let name = $state('');
	/** Lo que se está eligiendo. Vacío, el selector está cerrado. */
	let look = $state<ReturnType<typeof groupLook>>();
	let choosingCurrency = $state(false);
	const currency = $derived(currencyOf(group.currency));
	const empty = $derived(!expenses.length && !payments.length);
	let message = $state('');
	let leaveError = $state('');

	async function remove() {
		const yes = await confirmAction({
			title: `¿Eliminar ${group.name}?`,
			text: `Se eliminará para todas las personas del grupo, con todos sus movimientos. No se puede deshacer.${debts.length ? ' Todavía hay deudas sin saldar.' : ''}`,
			action: 'Eliminar grupo'
		});
		if (!yes) return;
		try {
			await deleteGroup(group.id);
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			message = `No se ha podido eliminar: ${cause instanceof Error ? cause.message : cause}`;
		}
	}

	async function leave() {
		leaveError = '';
		const owed = balance ? `${balance > 0 ? 'Te deben' : 'Debes'} ${formatMoney(Math.abs(balance), group.currency)}.` : '';
		// Archivado no se puede saldar nada: se avisa, pero no se deja a nadie atrapado.
		if (owed && !group.archivedAt) {
			leaveError = `${owed} Saldadlo antes de salir.`;
			return;
		}
		const yes = await confirmAction({
			title: `¿Salir de ${group.name}?`,
			text: `${owed ? `${owed} La deuda seguirá apuntada.` : 'Dejarás de verlo. Tus gastos se quedan para los demás.'} Para volver, tendrán que invitarte otra vez.`,
			action: 'Salir del grupo'
		});
		if (!yes) return;
		try {
			await leaveGroup(group, me);
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			leaveError = `No has podido salir: ${cause instanceof Error ? cause.message : cause}.`;
		}
	}

	function openRename() {
		name = group.name;
		renaming = true;
		focusField('group-name');
	}

	async function rename(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return focusField('group-name');
		message = '';
		try {
			await renameGroup(group, name.trim());
			renaming = false;
		} catch (cause) {
			message = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
		}
	}

	async function saveLook(event: SubmitEvent) {
		event.preventDefault();
		if (!look) return;
		message = '';
		try {
			await setGroupLook(group, look);
			look = undefined;
		} catch (cause) {
			message = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
		}
	}

	async function changeCurrency(code: string) {
		choosingCurrency = false;
		message = '';
		if (!(await setCurrency(group.id, code))) message = 'Alguien acaba de apuntar algo: la moneda ya no se puede cambiar.';
	}

	async function archive() {
		const { id } = group;
		if (debts.length) {
			const yes = await confirmAction({
				title: '¿Archivar con deudas pendientes?',
				text: 'Nadie podrá marcarlas como pagadas mientras esté archivado:',
				lines: debts.map((d) => `${nameOf(d.from)} debe ${formatMoney(d.amount, group.currency)} a ${nameOf(d.to)}`),
				action: 'Archivar',
				danger: false
			});
			if (!yes) return;
		}
		await setArchived(id, true);
		toast.show('Grupo archivado', () => setArchived(id, false));
	}
</script>

{#snippet money(note?: string)}
	<span class={['tile', 'symbol', { long: currency.symbol.length > 2 }]} aria-hidden="true">{currency.symbol}</span>
	<span class="grow">Moneda<span class="small muted note">{currency.name}{note}</span></span>
{/snippet}

<h2>Grupo</h2>
<ul class="list">
	{#if admin && !group.archivedAt}
		<li>
			<button class="row" aria-expanded={renaming} onclick={() => (renaming ? (renaming = false) : openRename())}>
				<span class="tile"><Icon name="pencil" /></span>
				<span class="grow">Cambiar nombre</span>
				<span class={['arrow', 'muted', { open: renaming }]}><Icon name="chevron-right" /></span>
			</button>
			{#if renaming}
				<form class="panel" novalidate onsubmit={rename}>
					<div class="field">
						<label for="group-name">Nombre del grupo</label>
						<div class="inline">
							<input id="group-name" autocomplete="off" aria-invalid={!name.trim()} aria-describedby="group-name-error" bind:value={name} />
							<button>Guardar</button>
						</div>
						<FieldError id="group-name-error" text={name.trim() ? '' : 'Ponle un nombre al grupo.'} />
					</div>
				</form>
			{/if}
		</li>
		<li>
			<button class="row" aria-expanded={Boolean(look)} onclick={() => (look = look ? undefined : { ...groupLook(group) })}>
				<CategoryTile category={groupLook(group)} />
				<span class="grow">Cambiar icono y color</span>
				<span class={['arrow', 'muted', { open: Boolean(look) }]}><Icon name="chevron-right" /></span>
			</button>
			{#if look}
				<form class="panel" aria-label="Icono y color" onsubmit={saveLook}>
					<LookPicker bind:icon={look.icon} bind:color={look.color} />
					<div class="actions end">
						<button class="primary">Guardar</button>
					</div>
				</form>
			{/if}
		</li>
	{/if}
	<li>
		{#if admin && !group.archivedAt && empty}
			<button class="row" aria-haspopup="dialog" onclick={() => (choosingCurrency = true)}>
				{@render money()}
				<span class="muted"><Icon name="chevron-right" /></span>
			</button>
		{:else}
			<div class="row">{@render money(admin && !group.archivedAt ? '. Ya no se puede cambiar: hay movimientos.' : '')}</div>
		{/if}
	</li>
	<li>
		<ShareAccounts {group} {expenses} {payments} {debts} {nameOf} />
	</li>
	{#if admin && !group.archivedAt}
		<li>
			<button class="row" onclick={archive}>
				<span class="tile"><Icon name="archive" /></span>
				<span class="grow">Archivar grupo</span>
			</button>
		</li>
	{/if}
</ul>
<p role="status">{message}</p>
{#if choosingCurrency}
	<CurrencyDialog value={group.currency} onchoose={changeCurrency} onclose={() => (choosingCurrency = false)} />
{/if}
{#if owner}
	<button class="link error delete" onclick={remove}>Eliminar grupo</button>
{:else}
	<button class="link error delete" onclick={leave}>Salir del grupo</button>
	{#if leaveError}<p class="error small leave-error" role="alert">{leaveError}</p>{/if}
{/if}

<style>
	form {
		margin: 0;
		gap: 0.8rem;
	}
	.list form.panel {
		padding-top: 0.2rem;
	}
	.inline {
		display: flex;
		gap: 0.6rem;
	}
	.symbol {
		background: var(--tint);
		color: var(--ink);
		font-weight: 700;
	}
	.symbol.long {
		font-size: 0.8rem;
	}
	.note {
		display: block;
	}
	.leave-error {
		text-align: center;
	}
	.delete {
		display: flex;
		margin: 1rem auto 0;
	}
</style>
