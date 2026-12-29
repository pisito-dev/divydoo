<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import { colorStyle, type ColorName } from '#lib/colors.ts';
	import { countTo } from '#lib/count.svelte.ts';
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	interface Props {
		/** Para que los importes suban o bajen cuando cambian. El de ejemplo no lo lleva. */
		groupId?: string;
		summaryUrl: string;
		color: ColorName;
		me?: Person;
		balance: number;
		debts: Paid[];
		spent: number;
		currency: string;
		nameOf: (id: string) => string;
	}
	let { groupId, summaryUrl, color, me, balance, debts, spent, currency, nameOf }: Props = $props();

	const mine = $derived(debts.filter((d) => d.from === me?.id || d.to === me?.id));
	const heading = $derived.by(() => {
		if (!me) return m.hero_spent();
		if (!balance) return m.home_settled();
		// Con una sola persona, su nombre va en el título y el importe no se repite.
		if (mine.length === 1) return balance > 0 ? m.hero_owes_you({ name: nameOf(mine[0].from) }) : m.hero_you_owe({ name: nameOf(mine[0].to) });
		return balance > 0 ? m.hero_owed() : m.hero_owe();
	});
	const amount = $derived(!me ? spent : Math.abs(balance));
	// svelte-ignore state_referenced_locally
	const [balanceNow, spentNow] = [
		countTo(groupId && `${groupId}:balance`, () => (me ? balance : spent)),
		countTo(groupId && `${groupId}:spent`, () => spent)
	];
</script>

<section aria-label={m.hero_label()} style={colorStyle(color)}>
	<div class="main">
		<!-- Las dos mitades del logo, con su mismo giro, asomando por la esquina. -->
		<svg viewBox="8 6 184 188" aria-hidden="true">
			<g transform="rotate(12 100 100)">
				<path d="M96 13a78 78 0 0 0 0 156z" fill="#fff" opacity="0.16" />
				<path d="M104 31a78 78 0 0 1 0 156z" fill="var(--mint)" />
			</g>
		</svg>
		<p class={['heading', { alone: !amount }]}>{heading}</p>
		{#if amount}<p class="amount num">{formatMoney(Math.abs(balanceNow.current), currency)}</p>{/if}
		{#if mine.length > 1}
			<dl>
				{#each mine as debt (debt.from + debt.to)}
					<dt>{nameOf(debt.from === me?.id ? debt.to : debt.from)}</dt>
					<dd class="num">{formatMoney(debt.amount, currency)}</dd>
				{/each}
			</dl>
		{/if}
	</div>
	<a href={summaryUrl}>
		<span class="grow">{me ? m.hero_expenses() : m.hero_see()}</span>
		{#if me}<strong class="num">{formatMoney(spentNow.current, currency)}</strong>{/if}
		<Icon name="chevron-right" />
	</a>
</section>

<style>
	section {
		overflow: hidden;
		margin: 1rem 0;
		border-radius: 22px;
		background: var(--cat-card);
		color: #fff;
	}
	.main {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		padding: 1.2rem 1.25rem;
	}
	.main svg {
		position: absolute;
		z-index: -1;
		/* La mitad verde queda fuera del alcance del importe, para que siempre se lea. */
		top: -5rem;
		right: -4rem;
		width: 10.5rem;
	}
	p {
		margin: 0;
	}
	.heading {
		max-width: calc(100% - 5rem);
		font-size: 1.1rem;
		font-weight: 650;
		overflow-wrap: anywhere;
	}
	.heading.alone {
		font-size: 1.9rem;
		font-weight: 800;
		letter-spacing: -0.015em;
	}
	.amount {
		font-size: clamp(2rem, 11vw, 2.6rem);
		line-height: 1.15;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	dl {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.25rem 1rem;
		margin: 0.7rem 0 0;
	}
	dt {
		overflow-wrap: anywhere;
	}
	dd {
		margin: 0;
		font-weight: 650;
		text-align: right;
	}
	a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3rem;
		padding: 0.6rem 0.9rem 0.6rem 1.25rem;
		background: rgb(0 0 0 / 0.16);
		color: #fff;
		text-decoration: none;
	}
	a:focus-visible {
		outline-color: #fff;
		outline-offset: -5px;
		border-radius: 0 0 22px 22px;
	}
</style>
