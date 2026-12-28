<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { colors, colorStyle, type ColorName } from '#lib/colors.ts';
	import { addCategory, updateCategory } from '#lib/data.ts';
	import type { CustomCategory, Group } from '#lib/db.ts';
	import { pickableIcons, type IconName } from '#lib/icons.ts';
	import { focusField } from '#lib/focus.ts';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		/** Sin ella, crea una nueva. */
		category?: CustomCategory;
		/** Con el id si se ha guardado. */
		ondone: (id?: string) => void;
		ondelete?: () => void;
	}
	let { group, catalog, category, ondone, ondelete }: Props = $props();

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
		if (!name.trim()) return 'Ponle un nombre.';
		const same = catalog.named(name);
		return same && same.id !== category?.id ? `Ya existe «${same.name}».` : '';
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
			failure = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
			saving = false;
		}
	}
</script>

<!-- No es un <form>: también se usa dentro del de los gastos. -->
<div class="editor" role="group" aria-label={category ? `Editar ${category.name}` : 'Nueva categoría'}>
	<div class="field">
		<label for="{uid}-name">Nombre</label>
		<input
			id="{uid}-name"
			autocomplete="off"
			maxlength="24"
			placeholder="Crossfit, niños, obras…"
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
	<fieldset>
		<legend>Color</legend>
		<div class="colors">
			{#each colors as option (option.name)}
				<label style={colorStyle(option.name)}>
					<input type="radio" name="{uid}-color" value={option.name} aria-label={option.label} bind:group={color} />
				</label>
			{/each}
		</div>
	</fieldset>
	<fieldset style={colorStyle(color)}>
		<legend>Icono</legend>
		<div class="icons">
			{#each pickableIcons as option (option)}
				<label>
					<input type="radio" name="{uid}-icon" value={option} aria-label={option} bind:group={icon} />
					<Icon name={option} />
				</label>
			{/each}
		</div>
	</fieldset>
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<div class="actions">
		<button type="button" class="primary" onclick={save}>{category ? 'Guardar' : 'Crear categoría'}</button>
		<button type="button" onclick={() => ondone()}>Cancelar</button>
		{#if ondelete}<button type="button" class="link error delete" onclick={ondelete}>Borrar</button>{/if}
	</div>
</div>

<style>
	.editor {
		display: grid;
		gap: 1rem;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin-top: 0.4rem;
	}
	.colors label {
		width: 2.75rem;
		border-radius: 50%;
	}
	.colors label::before {
		content: '';
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: var(--cat-bar);
	}
	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
		gap: 0.3rem;
		margin-top: 0.4rem;
	}
	label:has(input[type='radio']) {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		cursor: pointer;
	}
	.icons label {
		border-radius: 12px;
		background: var(--cat-bg);
		color: var(--cat-ink);
	}
	input[type='radio'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	label:has(:checked) {
		box-shadow: inset 0 0 0 2.5px var(--brand);
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	.delete {
		margin-left: auto;
	}
	p {
		margin: 0;
	}
</style>
