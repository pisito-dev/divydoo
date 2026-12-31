<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Catalog } from '#lib/category.ts';
	import { db, isMe, restorePerson, syncEnabled, watchMembers } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { repeatsWithout } from '#lib/include.ts';
	import { emailKey, notInvitedText, present } from '#lib/people.ts';
	import { roleOf } from '#lib/roles.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';
	import Avatar from './Avatar.svelte';
	import GonePeople from './GonePeople.svelte';
	import Icon from './Icon.svelte';
	import IncludeDialog from './IncludeDialog.svelte';
	import PersonOptions from './PersonOptions.svelte';

	interface Props {
		group: Group;
		people: Person[];
		admin: boolean;
		/** Si creaste tú el grupo: solo así se nombran admins. */
		owner: boolean;
		/** Quienes faltan por invitar. */
		missing: Person[];
		balances: Map<string, number>;
		expenses: Expense[];
		payments: Payment[];
		catalog: Catalog;
	}
	let { group, people, admin, owner, missing, balances, expenses, payments, catalog }: Props = $props();

	const user = db.cloud.currentUser;
	const members = $derived(watchMembers(group.id));
	const gone = $derived(people.filter((p) => p.leftAt));

	/** El id de la persona desplegada, de una en una. */
	let open = $state('');
	const toggle = (id: string) => (open = open === id ? '' : id);

	function status(person: Person) {
		if (!person.email) return m.person_not_invited();
		const { entered, rejected, admin, creator } = roleOf(person, $members);
		// Sin compartir aún no hay miembros, pero sí quien lo ha creado.
		const manages = admin || creator || emailKey(group.owner) === emailKey(person.email);
		if (entered) return manages ? m.person_admin({ email: person.email }) : person.email;
		return rejected ? m.person_rejected() : m.person_invited();
	}

	/** Quien acaba de volver, mientras se pregunta si va en los gastos que se repiten. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	async function restore({ id, name }: Person) {
		if ((await tryTo(() => restorePerson(id))) && repeatsWithout(id, expenses).length) joining = { id, name };
	}
</script>

{#snippet who(person: Person)}
	<Avatar {person} {people} />
	<span class="grow">
		{#if isMe(person, $user.email)}<strong>{m.person_you({ name: person.name })}</strong>{:else}{person.name}{/if}
		{#if syncEnabled}<span class="sub">{status(person)}</span>{/if}
	</span>
{/snippet}

<h2>{m.people_title()}</h2>
<ul class="list">
	{#each present(people) as person (person.id)}
		<li>
			{#if admin}
				<button class="row" aria-expanded={open === person.id} onclick={() => toggle(person.id)}>
					{@render who(person)}
					<Arrow open={open === person.id} />
				</button>
				{#if open === person.id}
					<PersonOptions
						{person}
						role={roleOf(person, $members)}
						isMe={isMe(person, $user.email)}
						{group}
						{people}
						{owner}
						balance={balances.get(person.id) ?? 0}
						{expenses}
						{payments}
						onclose={() => (open = '')}
					/>
				{/if}
			{:else}
				<div class="row">{@render who(person)}</div>
			{/if}
		</li>
	{/each}
	{#if admin}
		<li>
			<a class="row new" href="{resolve('/groups/[id]/people/new', { id: group.id })}?settings">
				<span class="tile new"><Icon name="plus" /></span>
				<span class="grow">{m.people_add()}{#if missing.length}<span class="sub">{notInvitedText(missing)}</span>{/if}</span>
				<Arrow go muted={false} />
			</a>
		</li>
	{/if}
</ul>
{#if gone.length}<GonePeople {gone} {people} {expenses} onrestore={admin ? restore : undefined} />{/if}

{#if joining}
	<IncludeDialog
		person={joining}
		{group}
		{people}
		{expenses}
		{catalog}
		onclose={() => (joining = undefined)}
	/>
{/if}
