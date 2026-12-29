<!-- Fila de Ajustes que manda las cuentas del grupo por un chat. Antes pregunta si con los gastos o sin ellos. -->
<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import type { Expense, Group, Payment } from '#lib/db.ts';
	import { groupSummary } from '#lib/group-summary.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, expenses, payments, debts, nameOf }: Props = $props();

	let open = $state(false);

	/** En el móvil abre el menú de compartir. Donde no lo hay, copia el texto. */
	async function share(detailed: boolean) {
		open = false;
		const text = groupSummary({ group, expenses, payments, debts, nameOf, detailed });
		try {
			if (navigator.share) await navigator.share({ title: group.name, text });
			else {
				await navigator.clipboard.writeText(text);
				toast.show('Cuentas copiadas');
			}
		} catch (cause) {
			if (!(cause instanceof Error && cause.name === 'AbortError')) toast.show('No se ha podido compartir');
		}
	}
</script>

<button class="row" aria-haspopup="dialog" onclick={() => (open = true)}>
	<span class="tile"><Icon name="share" /></span>
	<span class="grow">Compartir cuentas</span>
</button>

{#snippet option(title: string, text: string, detailed: boolean)}
	<li>
		<button class="row" onclick={() => share(detailed)}>
			<span class="grow">{title}<span class="sub">{text}</span></span>
			<span class="muted"><Icon name="chevron-right" /></span>
		</button>
	</li>
{/snippet}

{#if open}
	<dialog aria-labelledby="share-title" {@attach (dialog) => dialog.showModal()} onclose={() => (open = false)}>
		<div class="top">
			<h2 id="share-title">Compartir</h2>
			<button class="link close" aria-label="Cerrar" onclick={() => (open = false)}>×</button>
		</div>
		<ul class="list">
			{@render option('Resumen', 'Quién paga a quién y el total', false)}
			{@render option('Resumen y gastos', 'Con la lista de gastos y pagos', true)}
		</ul>
	</dialog>
{/if}

<style>
	dialog {
		width: min(24rem, calc(100vw - 2rem));
		padding: 1.2rem;
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--surface);
		color: var(--ink);
	}
	dialog::backdrop {
		background: rgb(20 14 43 / 0.55);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.9rem;
	}
	h2 {
		margin: 0;
		font-size: 1.35rem;
	}
	.close {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		font-size: 1.6rem;
	}
</style>
