<!-- Campo con lupa y, al escribir, una cruz para borrarlo. Al final, dentro de la misma caja, puede ir un filtro. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	interface Props {
		id?: string;
		value: string;
		label: string;
		/** Si `label` no cabe. */
		placeholder?: string;
		filter?: Snippet;
	}
	let { id, value = $bindable(), label, placeholder = label, filter }: Props = $props();
	let input = $state<HTMLInputElement>();
	export const focus = () => input?.focus();
	export const blur = () => input?.blur();
</script>

<div class="box">
	<div class="text">
		<Icon name="search" />
		<input {id} bind:this={input} bind:value type="search" aria-label={label} {placeholder} autocomplete="off" enterkeyhint="search" />
		{#if value}
			<button
				type="button"
				class="link"
				aria-label={m.search_clear()}
				onclick={() => {
					value = '';
					focus();
				}}><span aria-hidden="true">×</span></button
			>
		{/if}
	</div>
	{@render filter?.()}
</div>

<style>
	.box {
		display: flex;
		flex: 1;
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.box:has(input:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	.text {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.text > :global(svg) {
		position: absolute;
		left: 0.8rem;
		top: 50%;
		translate: 0 -50%;
		color: var(--muted);
		pointer-events: none;
	}
	/* Con la clase delante: los estilos de los campos (app.css) valen lo mismo que `input` solo, y ganaría el último en cargar. */
	.text input {
		appearance: none;
		display: block;
		min-height: calc(2.9rem - 2px);
		padding-inline: 2.7rem;
		border: 0;
		outline: none; /* lo lleva la caja */
		background: none;
	}
	/* Chrome pone su propia cruz. */
	input::-webkit-search-cancel-button {
		display: none;
	}
	button {
		position: absolute;
		right: 0;
		top: 0;
		width: 2.75rem;
		height: 100%;
		color: var(--muted);
		font-size: 1.5rem;
		line-height: 1;
	}
</style>
