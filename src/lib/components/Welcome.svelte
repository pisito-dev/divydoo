<!-- Lo que ve quien aún no ha entrado: el nombre y un grupo de ejemplo. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { computeBalances, simplifyDebts } from '#lib/balances.ts';
	import { createCatalog } from '#lib/category.ts';
	import { today } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { groupLook } from '#lib/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import GroupHero from './GroupHero.svelte';
	import Logo from './Logo.svelte';
	import Movements from './Movements.svelte';
	import Rich from './Rich.svelte';

	let { onstart }: { onstart: () => void } = $props();

	// Se pinta con los mismos componentes que uno de verdad: así se parece a la app aunque cambie.
	const group: Group = { id: 'demo', name: m.welcome_demo_group(), currency: 'EUR', icon: 'travel', color: 'teal', createdAt: 0 };
	const [me, other]: Person[] = [
		{ id: '1', name: m.welcome_demo_me(), groupId: group.id, createdAt: 0 },
		{ id: '2', name: m.welcome_demo_other(), groupId: group.id, createdAt: 1 }
	];
	const expense = (id: string, title: string, paidBy: string, each: number, createdAt: number): Expense => ({
		id,
		title,
		paidBy,
		createdAt,
		groupId: group.id,
		currency: group.currency,
		splits: { [me.id]: each, [other.id]: each },
		splitMode: 'equal',
		date: today()
	});
	const expenses = [expense('a', m.welcome_demo_dinner(), me.id, 3200, 2), expense('b', m.welcome_demo_fuel(), other.id, 1200, 1)];
	const balances = computeBalances([me.id, other.id], expenses, []);
	const nameOf = (id: string) => (id === me.id ? me.name : other.name);

	// Lo que Marcos debe sube hasta su valor cuando aparece la tarjeta, después de los gastos.
	const owed = balances.get(me.id) ?? 0;
	const count = new Tween(owed, { duration: 900 });
	const countUp = () =>
		untrack(() => {
			if (prefersReducedMotion.current) return;
			void count.set(100, { duration: 0 });
			void count.set(owed, { delay: 1100 });
		});
</script>

<div class="cover">
	<main>
		<header>
			<div class="brand">
				<span class="logo"><Logo /></span>
				<h1>Divydoo</h1>
			</div>
			<p class="claim"><Rich text={m.welcome_claim()} /></p>
		</header>

		<!-- Solo para mirar: ni se toca ni lo leen los lectores de pantalla. -->
		<div class="screen" inert aria-hidden="true" {@attach countUp}>
			<GroupHero
				color={groupLook(group).color}
				summaryUrl=""
				{me}
				balance={Math.round(count.current)}
				debts={simplifyDebts(balances)}
				spent={8800}
				currency={group.currency}
				{nameOf}
			/>
			<Movements {group} {expenses} payments={[]} {me} {nameOf} catalog={createCatalog([], expenses)} />
		</div>

		<button class="primary cta" onclick={onstart}>{m.welcome_start()}</button>
	</main>
</div>

<style>
	.cover {
		position: fixed;
		inset: 0;
		z-index: 10;
		overflow: auto;
		background:
			radial-gradient(28rem 20rem at 50% 0, var(--tint), transparent 100%),
			var(--bg);
	}
	main {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2.25rem;
		min-height: 100%;
		padding-block: max(1.5rem, env(safe-area-inset-top)) max(1.5rem, env(safe-area-inset-bottom));
	}
	header {
		text-align: center;
	}
	.brand {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
	}
	.logo {
		width: 4.5rem;
		animation: arrive 0.7s cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}
	h1 {
		font-size: 3.4rem;
	}
	.claim {
		font-size: 1.2rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--muted);
	}
	/* La pantalla de un grupo, desmontada en piezas sueltas. Un poco reducida para que quepa. */
	.screen {
		zoom: 0.94;
	}
	.screen :global(h2) {
		display: none;
	}
	.screen :global(section),
	.screen :global(li) {
		box-shadow: 0 16px 30px -20px #231653aa;
		animation: rise 0.5s ease-out both;
	}
	.screen :global(section) {
		animation-delay: 1.1s;
		rotate: -2deg;
		margin-block: 1rem 1.4rem;
	}
	.screen :global(ul) {
		display: grid;
		gap: 0.8rem;
		overflow: visible;
		background: none;
		border: 0;
	}
	.screen :global(li) {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		rotate: 1.8deg;
		animation-delay: 0.2s;
	}
	.screen :global(li:nth-child(2)) {
		rotate: -1.4deg;
		animation-delay: 0.6s;
	}
	/* Del ancho de su texto, no de la pantalla. */
	.cta {
		align-self: center;
		padding-inline: 2.4rem;
	}
	/* En móviles bajos, que quepa sin desplazar. */
	@media (max-height: 900px) {
		main {
			gap: 1.8rem;
		}
		.claim {
			margin-bottom: 0;
			font-size: 1.05rem;
		}
	}
	@media (max-height: 760px) {
		main {
			gap: 1.2rem;
		}
		.logo {
			width: 3.2rem;
		}
		h1 {
			font-size: 2.6rem;
		}
		.screen {
			zoom: 0.8;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-40deg);
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(1rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.logo,
		.screen :global(section),
		.screen :global(li) {
			animation: none;
		}
	}
</style>
