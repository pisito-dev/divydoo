<!-- Quienes ya no están en el grupo pero salen en sus gastos o pagos: sin ellos no cuadrarían las cuentas. -->
<script lang="ts">
	import type { Expense, Person } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { hasHistory } from '#lib/people.ts';
	import Arrow from './Arrow.svelte';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		gone: Person[];
		/** Todas las del grupo, para los colores. */
		people: Person[];
		expenses: Expense[];
		/** Sin él, solo se miran. */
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
