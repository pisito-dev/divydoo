<script lang="ts">
	import { isMe } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';

	interface Props {
		people: Person[];
		balances: Map<string, number>;
		currency: string;
		/** Email de quien está mirando, para marcar su línea. */
		me?: string;
	}
	let { people, balances, currency, me }: Props = $props();
	const max = $derived(Math.max(1, ...[...balances.values()].map(Math.abs)));
</script>

<ul class="list">
	{#each people as person (person.id)}
		{const value = $derived(balances.get(person.id) ?? 0)}
		<li class="line">
			<span class="grow">{person.name}{isMe(person, me) ? ' (tú)' : ''}</span>
			<span class={['num', { plus: value > 0, minus: value < 0 }]}>
				{value > 0 ? '+' : ''}{formatMoney(value, currency)}
			</span>
			<span class="axis" aria-hidden="true">
				<span class={['bar', { owes: value < 0 }]} style:width="{(Math.abs(value) / max) * 50}%"></span>
			</span>
		</li>
	{/each}
</ul>

<style>
	.line {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.35rem 0.75rem;
		padding: 0.7rem 1rem 0.8rem;
	}
	.num {
		font-weight: 700;
	}
	.axis {
		grid-column: 1 / -1;
		position: relative;
		height: 0.55rem;
		background: linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat;
	}
	.bar {
		position: absolute;
		inset: 0 auto 0 50%;
		background: var(--plus);
		border-radius: 0 99px 99px 0;
		transition: width 0.3s;
	}
	.bar.owes {
		inset: 0 50% 0 auto;
		background: var(--minus);
		border-radius: 99px 0 0 99px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
