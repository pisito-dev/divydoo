<script lang="ts">
	import { confirmation } from '#lib/confirm.svelte.ts';
	import { modal } from '#lib/modal.ts';
	import { m } from '#lib/paraglide/messages.js';

	const question = $derived(confirmation.current);
	/** Goes back to the first option with each question. */
	let chosen = $derived(question?.choice?.options[0].value ?? '');

	const cancel = () => question?.answer();
</script>

{#if question}
	<dialog
		class="sheet"
		aria-labelledby="confirm-title"
		aria-describedby="confirm-text"
		{@attach modal}
		oncancel={(event) => {
			event.preventDefault();
			cancel();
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
			<!-- Placed before the one that deletes: pressing Enter without looking deletes nothing. -->
			<button onclick={cancel}>{m.action_cancel()}</button>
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
</style>
