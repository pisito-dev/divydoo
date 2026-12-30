<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { db, isMe, restorePerson, syncEnabled, watchMembers } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { repeatsWithout } from '#lib/include.ts';
	import { emailKey } from '#lib/people.ts';
	import { roleOf } from '#lib/roles.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import AddPerson from './AddPerson.svelte';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import IncludeDialog from './IncludeDialog.svelte';
	import PersonOptions from './PersonOptions.svelte';

	interface Props {
		group: Group;
		people: Person[];
		admin: boolean;
		/** Si creaste tú el grupo: solo así se nombran admins. */
		owner: boolean;
		/** Vacío si no falta nadie por invitar. */
		inviteUrl: string;
		balances: Map<string, number>;
		expenses: Expense[];
		payments: Payment[];
		catalog: Catalog;
	}
	let { group, people, admin, owner, inviteUrl, balances, expenses, payments, catalog }: Props = $props();

	const user = db.cloud.currentUser;
	const members = $derived(watchMembers(group.id));

	/** Lo que está desplegado, de uno en uno: el id de una persona, o `NEW` para añadir a otra. */
	const NEW = 'new';
	let open = $state('');
	const toggle = (id: string) => (open = open === id ? '' : id);

	function status(person: Person) {
		if (person.leftAt) return m.person_gone();
		if (!person.email) return m.person_not_invited();
		const { entered, rejected, admin, creator } = roleOf(person, $members);
		// Sin compartir aún no hay miembros, pero sí quien lo ha creado.
		const manages = admin || creator || emailKey(group.owner) === emailKey(person.email);
		if (entered) return manages ? m.person_admin({ email: person.email }) : person.email;
		return rejected ? m.person_rejected() : m.person_invited();
	}

	/** Quien acaba de entrar, mientras se pregunta si va en los gastos que se repiten. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	function askToInclude(person: Pick<Person, 'id' | 'name'>) {
		if (repeatsWithout(person.id, expenses).length) joining = person;
	}
	function added(person: Pick<Person, 'id' | 'name'>) {
		open = '';
		askToInclude(person);
	}
	async function restore({ id, name }: Person) {
		if (await tryTo(() => restorePerson(id))) askToInclude({ id, name });
	}
</script>

{#snippet who(person: Person)}
	<Avatar {person} {people} />
	<span class="grow">
		{#if isMe(person, $user.email)}<strong>{m.person_you({ name: person.name })}</strong>{:else}{person.name}{/if}
		{#if person.leftAt || syncEnabled}<span class="sub">{status(person)}</span>{/if}
	</span>
{/snippet}

<h2>{m.people_title()}</h2>
<ul class="list">
	{#each people as person (person.id)}
		<li>
			{#if admin && !person.leftAt}
				<button class="row" aria-expanded={open === person.id} onclick={() => toggle(person.id)}>
					{@render who(person)}
					<span class={['arrow', 'muted', { open: open === person.id }]}><Icon name="chevron-right" /></span>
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
				<div class="row">
					{@render who(person)}
					{#if admin}
						<button class="link" aria-label={m.person_restore({ name: person.name })} onclick={() => restore(person)}>{m.action_restore()}</button>
					{/if}
				</div>
			{/if}
		</li>
	{/each}
	{#if admin}
		<li>
			<button class="row new" aria-expanded={open === NEW} onclick={() => toggle(NEW)}>
				<span class="tile new"><Icon name="plus" /></span>
				<span class="grow">{m.people_add()}</span>
				<span class={['arrow', { open: open === NEW }]}><Icon name="chevron-right" /></span>
			</button>
			{#if open === NEW}
				<div class="panel"><AddPerson {group} {people} onadd={added} /></div>
			{/if}
		</li>
	{/if}
	{#if inviteUrl}
		<li>
			<a class="row new" href={inviteUrl}>
				<span class="tile new"><Icon name="mail" /></span>
				<span class="grow">{m.action_invite()}</span>
				<Icon name="chevron-right" />
			</a>
		</li>
	{/if}
</ul>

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

<style>
	.list .panel {
		padding-top: 0;
	}
</style>
