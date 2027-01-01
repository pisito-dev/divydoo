<script lang="ts">
	import type { Paid } from '#lib/money/balances.ts';
	import { colorStyle, type ColorName } from '#lib/ui/colors.ts';
	import { countTo } from '#lib/ui/count.svelte.ts';
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import LogoHalves from '../ui/LogoHalves.svelte';

	interface Props {
		/** So that the amounts rise or fall when they change. The sample one doesn't have it. */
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
		// With a single person, their name goes in the title and the amount isn't repeated.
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
		<!-- The green half stays out of the amount's reach, so that it can always be read. -->
		<LogoHalves top="-5rem" right="-4rem" />
		<p class={['heading', { alone: !amount }]}>{heading}</p>
		{#if amount}<p class="amount num" style:--length={formatMoney(amount, currency).length}>{formatMoney(Math.abs(balanceNow.current), currency)}</p>{/if}
		{#if mine.length > 1}
			<dl>
				{#each mine as debt (debt.from + debt.to)}
					<dt class="cut">{nameOf(debt.from === me?.id ? debt.to : debt.from)}</dt>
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
		color: var(--cat-on);
	}
	.main {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		padding: 1.2rem 1.25rem;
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
		font-size: min(clamp(2rem, 11vw, 2.6rem), 136vw / var(--length, 1));
		line-height: 1.15;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	dl {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.25rem 1rem;
		margin: 0.7rem 0 0;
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
		color: inherit;
		text-decoration: none;
	}
	a:focus-visible {
		outline-color: currentColor;
		outline-offset: -5px;
		border-radius: 0 0 22px 22px;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.heading {
			max-width: none;
		}
		a {
			flex-wrap: wrap;
		}
		a .grow {
			flex-basis: 100%;
		}
		.main {
			padding-inline: 0.9rem;
		}
	}
</style>
