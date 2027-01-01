<!-- What people see before signing in: the name and a sample group and, further down, how it works. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { resolve } from '$app/paths';
	import { createCatalog } from '#lib/expenses/category.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Movements from '../expenses/Movements.svelte';
	import GroupHero from '../groups/GroupHero.svelte';
	import Logo from '../ui/Logo.svelte';
	import Rich from '../ui/Rich.svelte';
	import { demoGroup } from './demo.ts';
	import WelcomeQuestions from './WelcomeQuestions.svelte';
	import WelcomeSteps from './WelcomeSteps.svelte';

	let { onstart }: { onstart: () => void } = $props();

	let more = $state<HTMLElement>();

	// Drawn with the same components as a real one: that way it looks like the app even as that changes.
	const { group, me, dinner, petrol, owed, debts, nameOf } = demoGroup();
	const expenses = [dinner, petrol];

	// What Marcos owes counts up to its value when the card appears, after the expenses.
	const count = new Tween(owed, { duration: 900 });
	const countUp = () =>
		untrack(() => {
			if (prefersReducedMotion.current) return;
			void count.set(100, { duration: 0 });
			void count.set(owed, { delay: 1100 });
		});
</script>

{#snippet start()}<button class="primary" onclick={onstart}>{m.welcome_start()}</button>{/snippet}

<div class="cover">
	<main>
		<header>
			<div class="brand">
				<span class="logo"><Logo /></span>
				<h1>Divydoo</h1>
			</div>
			<p class="claim"><Rich text={m.welcome_claim()} /></p>
		</header>

		<!-- Only to look at: it can't be tapped and screen readers skip it. -->
		<div class="screen" inert aria-hidden="true" {@attach countUp}>
			<GroupHero
				color={groupLook(group).color}
				summaryUrl=""
				{me}
				balance={Math.round(count.current)}
				{debts}
				spent={8800}
				currency={group.currency}
				{nameOf}
			/>
			<Movements {group} {expenses} payments={[]} {me} {nameOf} catalog={createCatalog([], expenses)} />
		</div>

		<div class="start">
			{@render start()}
			<button class="link" onclick={() => more?.scrollIntoView({ behavior: prefersReducedMotion.current ? 'auto' : 'smooth' })}>{m.welcome_steps()}</button>
		</div>
	</main>

	<section class="more" bind:this={more}>
		<WelcomeSteps />
		<WelcomeQuestions />
		<div class="start">
			{@render start()}
			<a href={resolve('/privacy')}>{m.privacy()}</a>
		</div>
	</section>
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
	/* A group's screen, taken apart in loose pieces. Slightly smaller so that it fits. */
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
		/* The row inside has its own background: unclipped, it covers the rounded corners. */
		overflow: hidden;
		rotate: 1.8deg;
		animation-delay: 0.2s;
	}
	.screen :global(li:nth-child(2)) {
		rotate: -1.4deg;
		animation-delay: 0.6s;
	}
	.start {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
	}
	/* As wide as its text, not as the screen. */
	.start .primary {
		width: auto;
		padding-inline: 2.4rem;
	}
	.more {
		max-width: 34rem;
		margin: 0 auto;
		padding: 1rem 1rem max(2rem, env(safe-area-inset-bottom));
	}
	.more :global(h2) {
		margin-bottom: 1.2rem;
		font-size: 1.7rem;
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
	}
	.more .start {
		margin-top: 2.5rem;
	}
	/* On short phones, it should fit without scrolling. */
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
