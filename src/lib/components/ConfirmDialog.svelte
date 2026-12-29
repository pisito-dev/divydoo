<script lang="ts">
	import { confirmation } from '#lib/confirm.svelte.ts';
	import { modal } from '#lib/modal.ts';
	import CategoryTile from './CategoryTile.svelte';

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
		{#if question.items?.length}
			<ul class="items">
				{#each question.items as { look, name, text }, i (i)}
					<li>
						<CategoryTile category={look} />
						<span class="grow"><strong>{name}</strong><span class="sub">{text}</span></span>
					</li>
				{/each}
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
	h2 {
		font-size: 1.35rem;
		line-height: 1.15;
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
	.danger {
		background: light-dark(#b92546, #ff8fa5);
		border-color: transparent;
		color: light-dark(#ffffff, #140e2b);
	}
	.items {
		border: 1px solid var(--line);
		border-radius: 14px;
	}
	.items li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 0;
		padding: 0.6rem 0.85rem;
		overflow-wrap: anywhere;
	}
	.items .sub {
		white-space: pre-line; /* aquí hay que leerlo entero */
	}
	.items li + li {
		border-top: 1px solid var(--line);
	}
</style>
