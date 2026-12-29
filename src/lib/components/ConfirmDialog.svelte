<script lang="ts">
	import { confirmation } from '#lib/confirm.svelte.ts';
	import { modal } from '#lib/modal.ts';

	const question = $derived(confirmation.current);
	/** Vuelve a la primera opción con cada pregunta. */
	let chosen = $derived(question?.choice?.options[0].value ?? '');
</script>

{#if question}
	<dialog
		aria-labelledby="confirm-title"
		aria-describedby="confirm-text"
		{@attach modal}
		oncancel={(event) => {
			event.preventDefault();
			question.answer();
		}}
	>
		<h2 id="confirm-title">{question.title}</h2>
		<p id="confirm-text">{question.text}</p>
		{#if question.lines}
			<ul>
				{#each question.lines as line, i (i)}<li>{line}</li>{/each}
			</ul>
		{/if}
		{#if question.choice}
			<label class="choice">
				{question.choice.label}
				<select bind:value={chosen}>
					{#each question.choice.options as { value, label } (value)}<option {value}>{label}</option>{/each}
				</select>
			</label>
		{/if}
		<div class="actions">
			<!-- Va antes que el que borra: pulsar Intro sin mirar no borra nada. -->
			<button onclick={() => question.answer()}>Cancelar</button>
			<button class={question.danger === false ? 'primary' : 'danger'} onclick={() => question.answer(chosen)}>{question.action}</button>
		</div>
	</dialog>
{/if}

<style>
	dialog {
		width: min(24rem, calc(100vw - 2rem));
		padding: 1.4rem 1.3rem 1.3rem;
		border: 1px solid var(--edge);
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
	.choice {
		display: grid;
		gap: 0.6rem;
		margin-top: 1.2rem;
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
