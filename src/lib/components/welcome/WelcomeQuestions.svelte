<!-- What people wonder before signing in. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';

	const questions = $derived([
		[m.welcome_ask_install(), m.welcome_ask_install_text()],
		[m.welcome_ask_everyone(), m.welcome_ask_everyone_text()],
		[m.welcome_ask_seen(), m.welcome_ask_seen_text()]
	]);
</script>

<h2>{m.welcome_ask()}</h2>
<div class="list">
	{#each questions as [question, answer] (question)}
		<details>
			<summary><strong class="grow">{question}</strong><Arrow /></summary>
			<p class="muted">{answer}</p>
		</details>
	{/each}
</div>

<style>
	details + details {
		border-top: 1px solid var(--line);
	}
	summary {
		gap: 0.6rem;
		padding: 0.7rem 0.9rem;
		color: var(--ink);
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:focus-visible {
		outline-offset: -3px; /* the box clips whatever sticks out */
	}
	p {
		margin: -0.2rem 0 0;
		padding: 0 0.9rem 0.9rem;
	}
</style>
