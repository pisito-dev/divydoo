<!-- Those who are no longer in the group but appear in its expenses or payments: without them the accounts wouldn't add up. -->
<script lang="ts">
	import type { Expense, Person } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { hasHistory } from '#lib/people/people.ts';
	import Arrow from '../ui/Arrow.svelte';
	import Avatar from './Avatar.svelte';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		gone: Person[];
		/** Everyone in the group, for the colors. */
		people: Person[];
		expenses: Expense[];
		/** Without it, they can only be looked at. */
		onrestore?: (person: Person) => void;
	}
	let { gone, people, expenses, onrestore }: Props = $props();
</script>

<details class="list">
	<summary class="row">
		<span class="tile"><Icon name="users" /></span>
		<span class="grow">{m.people_gone({ count: gone.length })}</span>
		<Arrow />
	</summary>
	<ul>
		{#each gone as person (person.id)}
			<li class="row">
				<Avatar {person} {people} />
				<span class="grow">
					{person.name}<span class="sub">{hasHistory(person.id, expenses, []) ? m.person_has_expenses() : m.person_has_payments()}</span>
				</span>
				{#if onrestore}
					<button class="link" aria-label={m.person_restore({ name: person.name })} onclick={() => onrestore(person)}>{m.action_restore()}</button>
				{/if}
			</li>
		{/each}
	</ul>
</details>

<style>
	details {
		margin-top: 0.75rem;
	}
</style>
