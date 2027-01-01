<script lang="ts">
	import { colors, colorStyle, type ColorName } from '#lib/ui/colors.ts';
	import { pickableIcons, type IconName } from '#lib/ui/icons.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';

	let { icon = $bindable(), color = $bindable() }: { icon: IconName; color: ColorName } = $props();

	const uid = $props.id();
</script>

<fieldset>
	<legend>{m.look_color()}</legend>
	<div class="colors">
		{#each colors as option (option.name)}
			<label style={colorStyle(option.name)}>
				<input type="radio" name="{uid}-color" value={option.name} aria-label={option.label()} bind:group={color} />
			</label>
		{/each}
	</div>
</fieldset>
<fieldset style={colorStyle(color)}>
	<legend>{m.look_icon()}</legend>
	<div class="icons">
		{#each pickableIcons as option (option)}
			<label>
				<input type="radio" name="{uid}-icon" value={option} aria-label={option} bind:group={icon} />
				<Icon name={option} />
			</label>
		{/each}
	</div>
</fieldset>

<style>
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
</style>
