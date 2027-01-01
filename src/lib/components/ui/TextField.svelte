<!-- A text field with its label and its error, linked for screen readers. Anything else it gets goes to the <input>. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import FieldError from './FieldError.svelte';

	interface Props extends Omit<HTMLInputAttributes, 'id' | 'value' | 'children'> {
		id: string;
		label: string;
		value: string;
		error?: string;
		/** The button beside it. */
		action?: Snippet;
		/** What goes below. */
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
