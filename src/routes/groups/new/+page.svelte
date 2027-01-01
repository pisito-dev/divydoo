<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Arrow from '#lib/components/ui/Arrow.svelte';
	import CategoryTile from '#lib/components/categories/CategoryTile.svelte';
	import CurrencyPicker from '#lib/components/money/CurrencyPicker.svelte';
	import KnownPeople from '#lib/components/people/KnownPeople.svelte';
	import LookPicker from '#lib/components/groups/LookPicker.svelte';
	import SaveButton from '#lib/components/ui/SaveButton.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import TextField from '#lib/components/ui/TextField.svelte';
	import { reasonOf } from '#lib/common/errors.ts';
	import { firstPeople } from '#lib/people/first-people.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { createGroup, currentUser, watchContacts } from '#lib/data.ts';
	import { emailKey } from '#lib/people/people.ts';
	import { MAX_GROUP_NAME, MAX_PERSON_NAME } from '#lib/common/limits.ts';
	import { groupLook, type Look } from '#lib/groups/look.ts';
	import { getMyName, setMyName } from '#lib/people/my-name.ts';
	import { stored } from '#lib/device/stored.ts';
	import { m } from '#lib/paraglide/messages.js';

	const known = watchContacts();
	const contacts = $derived(($known ?? []).filter((c) => c.email !== emailKey($currentUser.email)));

	let name = $state('');
	/** The currency of the last group created from this phone: most people always use the same. */
	const LAST_CURRENCY = 'group-currency';
	let currency = $state(stored.get(LAST_CURRENCY) || 'EUR');
	/** Only what's picked by hand: the rest keeps changing with the name. */
	let picked = $state<Partial<Look>>({});
	const look = $derived(groupLook({ name, ...picked }));
	let myName = $state(getMyName());
	let names = $state('');
	let chosen = $state<string[]>([]);
	/** By email: another name for those called the same as someone else in the group. */
	let aliases = $state<Record<string, string>>({});
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);

	const guests = $derived(firstPeople({ myName, picks: contacts.filter((c) => chosen.includes(c.email)), aliases, names }));
	const nameError = $derived(tried && !name.trim() ? m.group_name_missing() : '');
	const myNameError = $derived(tried && !myName.trim() ? m.group_my_name_missing() : '');

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return; // a double tap doesn't create two groups
		failure = '';
		tried = true;
		if (nameError) return focusField('name');
		if (myNameError) return focusField('my-name');
		const wrong = guests.clashes.find((email) => guests.aliasErrors[email]);
		if (wrong) return focusField(`alias-${wrong}`);
		if (guests.namesError) return focusField('names');
		const me = myName.trim();
		saving = true;
		try {
			const id = await createGroup(name.trim(), currency, me, guests.others, guests.invited, { ...picked });
			// The first one you type becomes the default; a particular group's doesn't change it.
			if (!getMyName()) setMyName(me);
			stored.set(LAST_CURRENCY, currency);
			await goto(resolve('/groups/[id]/[[tab=tab]]', { id }), { replace: true });
		} catch (cause) {
			failure = m.group_create_failed({ reason: reasonOf(cause) });
			saving = false;
		}
	}
</script>

<main>
	<ScreenTitle title={m.group_new()} href={resolve('/')} label={m.back_groups()} />
	<form onsubmit={create}>
		<TextField id="name" label={m.group_name()} maxlength={MAX_GROUP_NAME} placeholder={m.group_name_placeholder()} error={nameError} bind:value={name} />
		<details class="list">
			<summary class="row">
				<CategoryTile category={look} />
				<span class="grow">
					{m.group_look()}
					<span class="sub">{picked.icon || picked.color ? m.group_look_manual() : m.group_look_auto()}</span>
				</span>
				<Arrow />
			</summary>
			<div class="panel look">
				<LookPicker
					bind:icon={() => look.icon, (icon) => (picked.icon = icon)}
					bind:color={() => look.color, (color) => (picked.color = color)}
				/>
			</div>
		</details>
		<TextField
			id="my-name"
			label={m.group_my_name()}
			maxlength={MAX_PERSON_NAME}
			autocomplete="given-name"
			error={myNameError}
			bind:value={myName}
		/>
		{#if contacts.length}
			<KnownPeople {contacts} bind:chosen clashes={guests.clashes} bind:aliases errors={tried ? guests.aliasErrors : {}} />
		{/if}
		<TextField
			id="names"
			label={contacts.length ? m.group_others_more() : m.group_others()}
			placeholder={m.group_others_placeholder()}
			error={tried ? guests.namesError : ''}
			bind:value={names}
		/>
		<CurrencyPicker bind:value={currency} />
		<SaveButton label={m.group_create()} {failure} disabled={saving} />
	</form>
</main>

<style>
	.look {
		display: grid;
		gap: 1rem;
		border-top: 1px solid var(--line);
	}
</style>
