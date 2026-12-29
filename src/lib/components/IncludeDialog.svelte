<!-- Al entrar alguien en un grupo con gastos que se repiten: si no se pregunta, siguen sin contar con esa persona. -->
<script lang="ts">
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { includeInRepeats } from '#lib/data.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { repeatsWithout, withPerson } from '#lib/include.ts';
	import { formatMoney } from '#lib/money.ts';
	import { nextOf } from '#lib/repeat.js';
	import { toast } from '#lib/toast.svelte.ts';
	import { modal } from '#lib/modal.ts';
	import CategoryTile from './CategoryTile.svelte';

	interface Props {
		person: Pick<Person, 'id' | 'name'>;
		group: Group;
		people: Person[];
		expenses: Expense[];
		catalog: Catalog;
		onclose: () => void;
	}
	let { person, group, people, expenses, catalog, onclose }: Props = $props();

	const isIn = (id: string) => people.some((p) => p.id === id && !p.leftAt);
	const money = (amount: number) => formatMoney(amount, group.currency);
	const items = $derived(
		repeatsWithout(person.id, expenses).map((expense) => {
			const now = nextOf(expense);
			const then = withPerson(expense, person.id);
			const sharing = Object.keys(now.splits).filter((id) => now.splits[id] && isIn(id));
			const total = totalOf(now.splits);
			const text = !then
				? 'Reparto exacto: cámbialo en el gasto'
				: then.splitMode === 'equal'
					? `${money(Math.round(total / (sharing.length || 1)))} → ${money(Math.round(total / (sharing.length + 1)))}`
					: `Por partes: a ${person.name}, ${money(then.splits[person.id])}`;
			// Si era de todos, lo normal es que ahora también. Uno que era solo de algunos, no.
			const everyone = people.every((p) => p.leftAt || p.id === person.id || now.splits[p.id]);
			return { expense, text, possible: Boolean(then), everyone };
		})
	);
	/** Solo lo que se ha cambiado a mano. */
	let picked = $state<Record<string, boolean>>({});
	const chosen = $derived(items.filter((i) => i.possible && (picked[i.expense.id] ?? i.everyone)).map((i) => i.expense.id));

	async function include() {
		// Al cerrar, la ventana desaparece y ya no se le puede preguntar quién era.
		const ids = chosen;
		const { id, name } = person;
		onclose();
		try {
			const undo = await includeInRepeats(id, ids);
			toast.show(`${name} entra en ${ids.length === 1 ? 'un gasto que se repite' : `${ids.length} gastos que se repiten`}`, undo);
		} catch {
			toast.show('No se ha podido incluir');
		}
	}
</script>

<dialog aria-labelledby="include-title" {@attach modal} oncancel={(event) => { event.preventDefault(); onclose(); }}>
	<h2 id="include-title">¿Incluir a {person.name} en los que se repiten?</h2>
	<p class="muted">Lo que toca a cada uno, desde el siguiente:</p>
	<ul class="list">
		{#each items as { expense, text, possible } (expense.id)}
			<li>
				<svelte:element this={possible ? 'label' : 'div'} class="row">
					<CategoryTile category={catalog.of(expense)} />
					<span class="grow">{expense.title || 'Gasto'}<span class="small muted">{text}</span></span>
					{#if possible}
						<input type="checkbox" bind:checked={() => chosen.includes(expense.id), (value) => (picked[expense.id] = value)} />
					{/if}
				</svelte:element>
			</li>
		{/each}
	</ul>
	<div class="actions">
		<button onclick={onclose}>Ahora no</button>
		<button class="primary" disabled={!chosen.length} onclick={include}>Incluir</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(24rem, calc(100vw - 2rem));
		padding: 1.4rem 1.3rem 1.3rem;
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--surface);
		color: var(--ink);
	}
	dialog::backdrop {
		background: rgb(20 14 43 / 0.55);
	}
	h2 {
		margin: 0;
		font-size: 1.35rem;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	p {
		margin: 0.6rem 0 0.9rem;
	}
	.list {
		max-height: 45vh;
		overflow: auto;
	}
	.row {
		font-weight: 500;
	}
	.grow span {
		display: block;
		font-weight: 400;
		font-variant-numeric: tabular-nums;
	}
	.actions {
		margin-top: 1.2rem;
	}
	.actions button {
		flex: 1 1 auto;
	}
</style>
