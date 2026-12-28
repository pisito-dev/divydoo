<script lang="ts">
	import { confirmation } from '#lib/confirm.svelte.ts';

	const question = $derived(confirmation.current);
</script>

{#if question}
	<dialog
		aria-labelledby="confirm-title"
		aria-describedby="confirm-text"
		{@attach (dialog) => dialog.showModal()}
		oncancel={(event) => {
			event.preventDefault();
			question.answer(false);
		}}
	>
		<h2 id="confirm-title">{question.title}</h2>
		<p id="confirm-text">{question.text}</p>
		{#if question.lines}
			<ul>
				{#each question.lines as line, i (i)}<li>{line}</li>{/each}
			</ul>
		{/if}
		<div class="actions">
			<!-- El primero recibe el foco: pulsar Intro sin mirar no borra nada. -->
			<button onclick={() => question.answer(false)}>Cancelar</button>
			<button class={question.danger === false ? 'primary' : 'danger'} onclick={() => question.answer(true)}>{question.action}</button>
		</div>
	</dialog>
{/if}

<style>
	dialog {
		width: min(24rem, calc(100vw - 2rem));
		padding: 1.4rem 1.3rem 1.3rem;
		border: 0;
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
	ul {
		max-height: 40vh;
		margin: 0.8rem 0 0;
		padding: 0;
		overflow: auto;
		list-style: none;
		font-variant-numeric: tabular-nums;
	}
	li + li {
		margin-top: 0.3rem;
	}
	.actions {
		margin-top: 1.2rem;
	}
	.actions button {
		flex: 1 1 auto;
	}
	.danger {
		background: light-dark(#b92546, #ff8fa5);
		border-color: transparent;
		color: light-dark(#ffffff, #140e2b);
	}
</style>
