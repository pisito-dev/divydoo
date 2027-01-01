<!-- Which group you're invited to and who's in it. In the group's color, like its card inside the app. -->
<script lang="ts">
	import { colorStyle } from '#lib/ui/colors.ts';
	import type { Person } from '#lib/db.ts';
	import type { Invitation } from '#lib/people/invite-link.svelte.ts';
	import { listOf } from '#lib/common/locale.svelte.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from './Avatar.svelte';
	import CategoryTile from '../categories/CategoryTile.svelte';
	import LogoHalves from '../ui/LogoHalves.svelte';
	import StickyBar from '../ui/StickyBar.svelte';

	interface Props {
		group: Invitation['group'];
		/** Empty if it can't be known yet. */
		people?: Person[];
		/** What goes above the name: "Mati invites you to". */
		heading: string;
		/** Id of who you already are, if you've joined. */
		me?: string;
	}
	let { group, people = [], heading, me }: Props = $props();

	const SHOWN = 4;
	const look = $derived(groupLook(group));
	/** You, at the end: "Mati, Leo and you". */
	const everyone = $derived([...people.filter((p) => p.id !== me), ...people.filter((p) => p.id === me)]);
	const names = $derived.by(() => {
		const all = everyone.map((p) => (p.id === me ? m.you_in_list() : p.name));
		const more = all.length - SHOWN;
		return listOf(more > 0 ? [...all.slice(0, SHOWN - 1), m.join_more({ count: more + 1 })] : all);
	});
</script>

<section style={colorStyle(look.color)}>
	<LogoHalves top="-4rem" right="-3.4rem" />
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
<StickyBar title={group.name} {look} />

<style>
	section {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		margin: 1.2rem 0 1.6rem;
		padding: 1.2rem 1.25rem;
		border-radius: 22px;
		background: var(--cat-card);
		color: var(--cat-on);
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
