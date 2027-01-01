<script lang="ts">
	import type { Catalog } from '#lib/expenses/category.ts';
	import type { ColorName } from '#lib/ui/colors.ts';
	import { addCategory, updateCategory } from '#lib/data.ts';
	import type { CustomCategory, Group } from '#lib/db.ts';
	import { saveError } from '#lib/common/errors.ts';
	import type { IconName } from '#lib/ui/icons.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from '../ui/FieldError.svelte';
	import LookPicker from '../groups/LookPicker.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		/** Without it, creates a new one. */
		category?: CustomCategory;
		/** With the id if it was saved. */
		ondone: (id?: string) => void;
		ondelete?: () => void;
		/** It's closed from the row that opened it: no need for "Cancel". */
		collapsible?: boolean;
	}
	let { group, catalog, category, ondone, ondelete, collapsible = false }: Props = $props();

	const uid = $props.id();
	// svelte-ignore state_referenced_locally
	let name = $state(category?.name ?? '');
	// svelte-ignore state_referenced_locally
	let icon = $state<IconName>(category?.icon ?? 'heart');
	// svelte-ignore state_referenced_locally
	let color = $state<ColorName>(category?.color ?? 'violet');
	let tried = $state(false);
	let failure = $state('');
	const nameError = $derived.by(() => {
		if (!tried) return '';
		if (!name.trim()) return m.category_name_missing();
		const same = catalog.named(name);
		return same && same.id !== category?.id ? m.category_exists({ name: same.name }) : '';
	});
	let saving = false;

	async function save() {
		const trimmed = name.trim();
		failure = '';
		tried = true;
		if (nameError) return focusField(`${uid}-name`);
		if (saving) return;
		saving = true;
		tried = false; // once saved, its own name already exists
		try {
			if (category) {
				await updateCategory(category.id, { name: trimmed, icon, color });
				ondone(category.id);
			} else ondone(await addCategory(group, { name: trimmed, icon, color }));
		} catch (cause) {
			failure = saveError(cause);
			saving = false;
		}
	}
</script>

<!-- Not a <form>: it's also used inside the expense one. -->
<div class="editor" role="group" aria-label={category ? m.category_edit({ name: category.name }) : m.category_new()}>
	<div class="field">
		<label for="{uid}-name">{m.field_name()}</label>
		<input
			id="{uid}-name"
			autocomplete="off"
			maxlength="24"
			placeholder={m.category_placeholder()}
			bind:value={name}
			aria-invalid={Boolean(nameError)}
			aria-describedby="{uid}-name-error"
			{@attach (input) => input.focus()}
			onkeydown={(event) => {
				if (event.key !== 'Enter' || event.isComposing) return;
				event.preventDefault();
				save();
			}}
		/>
		<FieldError id="{uid}-name-error" text={nameError} />
	</div>
	<LookPicker bind:icon bind:color />
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<div class="actions end">
		{#if ondelete}<button type="button" class="link error" onclick={ondelete}>{m.action_delete()}</button>{/if}
		{#if !collapsible}<button type="button" onclick={() => ondone()}>{m.action_cancel()}</button>{/if}
		<button type="button" class="primary" onclick={save}>{category ? m.action_save() : m.category_create()}</button>
	</div>
</div>

<style>
	.editor {
		display: grid;
		gap: 1rem;
	}
	p {
		margin: 0;
	}
</style>
