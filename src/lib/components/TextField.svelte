<!-- Un campo de texto con su etiqueta y su error, enlazados para el lector de pantalla. Lo demás que reciba va al <input>. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import FieldError from './FieldError.svelte';

	interface Props extends Omit<HTMLInputAttributes, 'id' | 'value' | 'children'> {
		id: string;
		label: string;
		value: string;
		error?: string;
		/** El botón que va a su lado. */
		action?: Snippet;
		/** Lo que va debajo. */
		children?: Snippet;
	}
	let { id, label, value = $bindable(), error = '', action, children, ...rest }: Props = $props();
</script>

{#snippet input()}
	<input {id} autocomplete="off" aria-invalid={Boolean(error)} aria-describedby="{id}-error" {...rest} bind:value />
{/snippet}

<div class="field">
	<label for={id}>{label}</label>
	{#if action}
		<div class="inline">{@render input()}{@render action()}</div>
	{:else}
		{@render input()}
	{/if}
	<FieldError id="{id}-error" text={error} />
	{@render children?.()}
</div>
