<!-- Campo con lupa y, al escribir, una cruz para borrarlo. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	let { value = $bindable(), label }: { value: string; label: string } = $props();
	let input = $state<HTMLInputElement>();
	export const focus = () => input?.focus();
	export const blur = () => input?.blur();
</script>

<div class="box">
	<Icon name="search" />
	<input bind:this={input} bind:value type="search" aria-label={label} placeholder={label} autocomplete="off" enterkeyhint="search" />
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

<style>
	.box {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.box > :global(svg) {
		position: absolute;
		left: 0.8rem;
		top: 50%;
		translate: 0 -50%;
		color: var(--muted);
		pointer-events: none;
	}
	.box input {
		appearance: none;
		padding-inline: 2.7rem;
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
