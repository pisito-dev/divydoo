<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { addCategory, updateCategory } from '#lib/data.ts';
	import type { CustomCategory, Group } from '#lib/db.ts';
	import { pickableIcons, type IconName } from '#lib/icons.ts';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		/** Sin ella, crea una nueva. */
		category?: CustomCategory;
		/** Con el id si se ha guardado. */
		ondone: (id?: string) => void;
	}
	let { group, catalog, category, ondone }: Props = $props();

	const uid = $props.id();
	// svelte-ignore state_referenced_locally
	let name = $state(category?.name ?? '');
	// svelte-ignore state_referenced_locally
	let icon = $state<IconName>(category?.icon ?? 'heart');
	let error = $state('');
	let saving = false;

	async function save() {
		const trimmed = name.trim();
		if (!trimmed) return (error = 'Ponle un nombre.');
		const same = catalog.named(trimmed);
		if (same && same.id !== category?.id) return (error = `Ya existe «${same.name}».`);
		if (saving) return;
		saving = true;
		try {
			if (category) {
				await updateCategory(category.id, { name: trimmed, icon });
				ondone(category.id);
			} else ondone(await addCategory(group, { name: trimmed, icon }));
		} catch (cause) {
			error = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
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
			oninput={() => (error = '')}
			{@attach (input) => input.focus()}
			onkeydown={(event) => {
				if (event.key !== 'Enter' || event.isComposing) return;
				event.preventDefault();
				save();
			}}
		/>
	</div>
	<fieldset>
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
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<div class="actions">
		<button type="button" class="primary" onclick={save}>{category ? 'Guardar' : 'Crear categoría'}</button>
		<button type="button" onclick={() => ondone()}>Cancelar</button>
	</div>
</div>

<style>
	.editor {
		display: grid;
		gap: 1rem;
	}
	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
		gap: 0.3rem;
		margin-top: 0.4rem;
	}
	.icons label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 12px;
		background: var(--tint);
		color: var(--brand);
		cursor: pointer;
	}
	.icons input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.icons label:has(:checked) {
		background: var(--brand);
		color: var(--on-brand);
	}
	.icons label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	p {
		margin: 0;
	}
</style>
