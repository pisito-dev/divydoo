<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import type { ColorName } from '#lib/colors.ts';
	import { addCategory, updateCategory } from '#lib/data.ts';
	import type { CustomCategory, Group } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import type { IconName } from '#lib/icons.ts';
	import { focusField } from '#lib/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from './FieldError.svelte';
	import LookPicker from './LookPicker.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		/** Sin ella, crea una nueva. */
		category?: CustomCategory;
		/** Con el id si se ha guardado. */
		ondone: (id?: string) => void;
		ondelete?: () => void;
		/** Se cierra desde la fila que lo abrió: sobra «Cancelar». */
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
		tried = false; // al guardarse, su propio nombre ya existe
		try {
			if (category) {
				await updateCategory(category.id, { name: trimmed, icon, color });
				ondone(category.id);
			} else ondone(await addCategory(group, { name: trimmed, icon, color }));
		} catch (cause) {
			failure = m.error_save({ reason: reasonOf(cause) });
			saving = false;
		}
	}
</script>

<!-- No es un <form>: también se usa dentro del de los gastos. -->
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
