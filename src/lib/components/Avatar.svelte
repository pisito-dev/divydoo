<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import Photo from './Photo.svelte';

	/** The color depends on the position in the group: that way it doesn't repeat until the ninth person. */
	let { person, people, small = false }: { person: Person; people: Person[]; small?: boolean } = $props();

	const colors = ['#ffcf33', '#8fd0ff', '#ff9f85', '#a6e08c', '#d5b0ff', '#ff9ecb', '#74dfcd', '#d3d8ee'];
	const color = $derived(colors[Math.max(0, people.findIndex((p) => p.id === person.id)) % colors.length]);
	const initials = $derived.by(() => {
		const letters = [...person.name.toUpperCase()];
		const clash = people.some((p) => p.id !== person.id && [...p.name.toUpperCase()][0] === letters[0]);
		return letters.slice(0, clash ? 2 : 1).join('');
	});
</script>

<span class={{ small }} style:background={color} title={person.name} aria-hidden="true">
	{initials}
	<Photo email={person.email} />
</span>

<style>
	span {
		position: relative;
		overflow: hidden;
		flex: none;
		display: inline-grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		color: #231653;
		font-weight: 750;
		font-size: 0.95rem;
	}
	.small {
		width: 1.7rem;
		height: 1.7rem;
		font-size: 0.7rem;
	}
</style>
