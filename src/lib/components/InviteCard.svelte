<!-- A qué grupo te invitan y quién está. Con el color del grupo, como su tarjeta de dentro. -->
<script lang="ts">
	import { colorStyle } from '#lib/colors.ts';
	import type { Person } from '#lib/db.ts';
	import type { Invitation } from '#lib/invite-link.svelte.ts';
	import { listOf } from '#lib/locale.svelte.ts';
	import { groupLook } from '#lib/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from './Avatar.svelte';
	import CategoryTile from './CategoryTile.svelte';

	interface Props {
		group: Invitation['group'];
		/** Vacío si aún no se puede saber. */
		people?: Person[];
		/** Lo que va encima del nombre: «Mati te invita a». */
		heading: string;
		/** Id de quien ya eres, si has entrado. */
		me?: string;
	}
	let { group, people = [], heading, me }: Props = $props();

	const SHOWN = 4;
	const look = $derived(groupLook(group));
	/** Tú, al final: «Mati, Leo y tú». */
	const everyone = $derived([...people.filter((p) => p.id !== me), ...people.filter((p) => p.id === me)]);
	const names = $derived.by(() => {
		const all = everyone.map((p) => (p.id === me ? m.you_in_list() : p.name));
		const more = all.length - SHOWN;
		return listOf(more > 0 ? [...all.slice(0, SHOWN - 1), m.join_more({ count: more + 1 })] : all);
	});
</script>

<section style={colorStyle(look.color)}>
	<!-- Las dos mitades del logo, asomando por la esquina. -->
	<svg viewBox="8 6 184 188" aria-hidden="true">
		<g transform="rotate(12 100 100)">
			<path d="M96 13a78 78 0 0 0 0 156z" fill="#fff" opacity="0.16" />
			<path d="M104 31a78 78 0 0 1 0 156z" fill="var(--mint)" />
		</g>
	</svg>
	<CategoryTile category={look} />
	<p class="heading">{heading}</p>
	<h1>{group.name}</h1>
	{#if people.length}
		<p class="people">
			<span class="faces" aria-hidden="true">
				{#each everyone.slice(0, SHOWN) as person (person.id)}<Avatar {person} {people} small />{/each}
			</span>
			<span>{names}</span>
		</p>
	{/if}
</section>

<style>
	section {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		margin: 1.2rem 0 1.6rem;
		padding: 1.2rem 1.25rem;
		border-radius: 22px;
		background: var(--cat-card);
		color: #fff;
	}
	svg {
		position: absolute;
		z-index: -1;
		top: -4rem;
		right: -3.4rem;
		width: 10.5rem;
	}
	p {
		margin: 0;
	}
	.heading {
		margin-top: 0.8rem;
		font-weight: 600;
	}
	h1 {
		font-size: 2.3rem;
		line-height: 1.15;
	}
	.people {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-top: 0.8rem;
		font-size: 0.95rem;
	}
	.faces {
		display: flex;
		gap: 0.15rem;
	}
</style>
