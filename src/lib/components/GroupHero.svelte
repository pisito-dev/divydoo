<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import { colorStyle, type ColorName } from '#lib/colors.ts';
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';

	interface Props {
		summaryUrl: string;
		color: ColorName;
		me?: Person;
		balance: number;
		debts: Paid[];
		spent: number;
		currency: string;
		nameOf: (id: string) => string;
	}
	let { summaryUrl, color, me, balance, debts, spent, currency, nameOf }: Props = $props();

	const mine = $derived(debts.filter((d) => d.from === me?.id || d.to === me?.id));
	const heading = $derived.by(() => {
		if (!me) return 'Gastado entre todos';
		return balance > 0 ? 'Te deben' : balance < 0 ? 'Debes' : 'Estás en paz';
	});
	const amount = $derived(!me ? spent : Math.abs(balance));
</script>

<section aria-label="Resumen" style={colorStyle(color)}>
	<!-- Las dos mitades del logo, con su mismo giro, asomando por la esquina. -->
	<svg viewBox="8 6 184 188" aria-hidden="true">
		<g transform="rotate(12 100 100)">
			<path d="M96 13a78 78 0 0 0 0 156z" fill="#fff" opacity="0.16" />
			<path d="M104 31a78 78 0 0 1 0 156z" fill="var(--mint)" />
		</g>
	</svg>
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
	section {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		margin: 1rem 0;
		padding: 1.2rem 1.25rem 1.3rem;
		border-radius: 22px;
		background: var(--cat-card);
		color: #fff;
	}
	svg {
		position: absolute;
		z-index: -1;
		right: -2.4rem;
		bottom: -5.2rem; /* por debajo del importe, para que siempre se lea */
		width: 10.5rem;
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
		color: rgb(255 255 255 / 0.9);
	}
</style>
