<!-- When someone joins a group with repeating expenses: unless it asks, those go on without counting that person. -->
<script lang="ts">
	import { totalOf } from '#lib/money/balances.ts';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { includeInRepeats } from '#lib/data.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { repeatsWithout, withPerson } from '#lib/recurring/include.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { nextOf } from '#lib/recurring/repeat.js';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { modal } from '#lib/ui/modal.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryTile from '../categories/CategoryTile.svelte';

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
				? m.include_exact()
				: then.splitMode === 'equal'
					? `${money(Math.round(total / (sharing.length || 1)))} → ${money(Math.round(total / (sharing.length + 1)))}`
					: m.include_shares({ name: person.name, amount: money(then.splits[person.id]) });
			// If it was for everyone, it normally should be now too. One that was only for a few, no.
			const everyone = people.every((p) => p.leftAt || p.id === person.id || now.splits[p.id]);
			return { expense, text, possible: Boolean(then), everyone };
		})
	);
	/** Only what has been changed by hand. */
	let picked = $state<Record<string, boolean>>({});
	const chosen = $derived(items.filter((i) => i.possible && (picked[i.expense.id] ?? i.everyone)).map((i) => i.expense.id));

	async function include() {
		// On closing, the dialog goes away and can no longer be asked who it was.
		const ids = chosen;
		const { id, name } = person;
		onclose();
		try {
			const undo = await includeInRepeats(id, ids);
			toast.show(m.include_done({ name, count: ids.length }), undo);
		} catch {
			toast.show(m.include_failed());
		}
	}
</script>

<dialog class="sheet" aria-labelledby="include-title" {@attach modal} oncancel={(event) => { event.preventDefault(); onclose(); }}>
	<h2 id="include-title">{m.include_title({ name: person.name })}</h2>
	<p class="muted">{m.include_text()}</p>
	<ul class="list">
		{#each items as { expense, text, possible } (expense.id)}
			<li>
				<svelte:element this={possible ? 'label' : 'div'} class="row">
					<CategoryTile category={catalog.of(expense)} />
					<span class="grow">{expense.title || m.expense_untitled()}<span class="small muted">{text}</span></span>
					{#if possible}
						<input type="checkbox" bind:checked={() => chosen.includes(expense.id), (value) => (picked[expense.id] = value)} />
					{/if}
				</svelte:element>
			</li>
		{/each}
	</ul>
	<div class="actions">
		<button onclick={onclose}>{m.include_later()}</button>
		<button class="primary" disabled={!chosen.length} onclick={include}>{m.include_action()}</button>
	</div>
</dialog>

<style>
	h2 {
		font-size: 1.35rem;
		line-height: 1.15;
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
</style>
