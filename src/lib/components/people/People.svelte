<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { currentUser, isMe, restorePerson, syncEnabled, watchMembers } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { repeatsWithout } from '#lib/recurring/include.ts';
	import { emailKey, notInvitedText, present } from '#lib/people/people.ts';
	import { roleOf } from '#lib/people/roles.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import Avatar from './Avatar.svelte';
	import GonePeople from './GonePeople.svelte';
	import Icon from '../ui/Icon.svelte';
	import IncludeDialog from '../recurring/IncludeDialog.svelte';
	import PersonOptions from './PersonOptions.svelte';

	interface Props {
		group: Group;
		people: Person[];
		admin: boolean;
		/** Whether you created the group: only then can admins be named. */
		owner: boolean;
		/** Those still to be invited. */
		missing: Person[];
		balances: Map<string, number>;
		expenses: Expense[];
		payments: Payment[];
		catalog: Catalog;
	}
	let { group, people, admin, owner, missing, balances, expenses, payments, catalog }: Props = $props();

	const members = $derived(watchMembers(group.id));
	const gone = $derived(people.filter((p) => p.leftAt));

	/** The id of the unfolded person, one at a time. */
	let open = $state('');
	const toggle = (id: string) => (open = open === id ? '' : id);

	function status(person: Person) {
		if (!person.email) return m.person_not_invited();
		const { entered, rejected, admin, creator } = roleOf(person, $members);
		// Before sharing there are no members yet, but there is someone who created it.
		const manages = admin || creator || emailKey(group.owner) === emailKey(person.email);
		if (entered) return manages ? m.person_admin({ email: person.email }) : person.email;
		return rejected ? m.person_rejected() : m.person_invited();
	}

	/** Whoever has just come back, while asking whether they go in the repeating expenses. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	async function restore({ id, name }: Person) {
		if ((await tryTo(() => restorePerson(id))) && repeatsWithout(id, expenses).length) joining = { id, name };
	}
</script>

{#snippet who(person: Person)}
	<Avatar {person} {people} />
	<span class="grow">
		{#if isMe(person, $currentUser.email)}<strong>{m.person_you({ name: person.name })}</strong>{:else}{person.name}{/if}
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
						isMe={isMe(person, $currentUser.email)}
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
