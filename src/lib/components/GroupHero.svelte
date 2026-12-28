<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';

	interface Props {
		summaryUrl: string;
		me?: Person;
		balance: number;
		debts: Paid[];
		spent: number;
		currency: string;
		nameOf: (id: string) => string;
	}
	let { summaryUrl, me, balance, debts, spent, currency, nameOf }: Props = $props();

	const mine = $derived(debts.filter((d) => d.from === me?.id || d.to === me?.id));
	const heading = $derived.by(() => {
		if (!me) return 'Gastado entre todos';
		return balance > 0 ? 'Te deben' : balance < 0 ? 'Debes' : 'Estás en paz';
	});
	const amount = $derived(!me ? spent : Math.abs(balance));
</script>

<section aria-label="Resumen">
	<p class="heading">{heading}</p>
	{#if amount}<p class="amount num">{formatMoney(amount, currency)}</p>{/if}
	{#each mine as debt (debt.from + debt.to)}
		<p class="line">
			{debt.from === me?.id ? `Paga a ${nameOf(debt.to)}` : `Te paga ${nameOf(debt.from)}`}
			<strong class="num">{formatMoney(debt.amount, currency)}</strong>
		</p>
	{/each}
	{#if me}
		<p class="line quiet">El grupo ha gastado {formatMoney(spent, currency)}</p>
	{/if}
	<a href={summaryUrl}>Ver en qué</a>
</section>

<style>
	/* Los dos semicírculos del icono, asomando por la esquina. */
	section {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		margin: 1rem 0;
		padding: 1.2rem 1.25rem 1.3rem;
		border-radius: 22px;
		background: #5b36d6;
		color: #fff;
	}
	section::before,
	section::after {
		content: '';
		position: absolute;
		z-index: -1;
		width: 4.4rem;
		height: 8.8rem;
	}
	section::before {
		right: 3.2rem;
		bottom: -4.6rem;
		border-radius: 8.8rem 0 0 8.8rem;
		background: #7453e4;
	}
	section::after {
		right: -1.6rem;
		bottom: -3.6rem;
		border-radius: 0 8.8rem 8.8rem 0;
		background: var(--mint);
	}
	p {
		margin: 0;
	}
	.heading {
		font-size: 1.1rem;
		font-weight: 650;
	}
	.amount {
		font-size: 2.6rem;
		line-height: 1.15;
		font-weight: 800;
		letter-spacing: -0.02em;
		margin-bottom: 0.4rem;
	}
	.line {
		max-width: calc(100% - 7.5rem);
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		margin-bottom: -0.7rem;
		color: #fff;
	}
	.quiet {
		margin-top: 0.35rem;
		font-size: 0.85rem;
		color: #e9e2ff;
	}
</style>
