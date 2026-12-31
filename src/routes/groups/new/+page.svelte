<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Arrow from '#lib/components/Arrow.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import CurrencyPicker from '#lib/components/CurrencyPicker.svelte';
	import LookPicker from '#lib/components/LookPicker.svelte';
	import SaveButton from '#lib/components/SaveButton.svelte';
	import ScreenTitle from '#lib/components/ScreenTitle.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { createGroup, db, watchContacts } from '#lib/data.ts';
	import { emailKey, namesIn, sameName } from '#lib/people.ts';
	import { MAX_GROUP_NAME, MAX_PERSON_NAME } from '#lib/limits.ts';
	import { groupLook, type Look } from '#lib/look.ts';
	import { getMyName, setMyName } from '#lib/my-name.ts';
	import { m } from '#lib/paraglide/messages.js';

	const known = watchContacts();
	const user = db.cloud.currentUser;
	const contacts = $derived(($known ?? []).filter((c) => c.email !== emailKey($user.email)));

	let name = $state('');
	let currency = $state('EUR');
	/** Only what's picked by hand: the rest keeps changing with the name. */
	let picked = $state<Partial<Look>>({});
	const look = $derived(groupLook({ name, ...picked }));
	let myName = $state(getMyName());
	let names = $state('');
	let chosen = $state<string[]>([]);
	/** By email: the name of anyone called the same as someone else in the group. */
	let aliases = $state<Record<string, string>>({});
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);

	const picks = $derived(contacts.filter((c) => chosen.includes(c.email)));
	/** Emails of those who need another name: they're called the same as you or as someone further up. */
	const clashes = $derived(
		picks
			.filter((c, i) => sameName(c.name, myName) || picks.slice(0, i).some((other) => sameName(other.name, c.name)))
			.map((c) => c.email)
	);
	const invited = $derived(
		picks.map((c) => (clashes.includes(c.email) ? { ...c, name: (aliases[c.email] ?? c.name).trim() } : c))
	);
	const aliasErrors = $derived.by(() => {
		const errors: Record<string, string> = {};
		if (!tried) return errors;
		for (const { email, name } of invited.filter((c) => clashes.includes(c.email))) {
			if (!name) errors[email] = m.person_name_missing();
			else if (sameName(name, myName) || invited.some((c) => c.email !== email && sameName(c.name, name)))
				errors[email] = m.person_name_taken();
		}
		return errors;
	});
	const others = $derived.by(() => {
		const taken = [myName, ...invited.map((c) => c.name)];
		return namesIn(names).filter((name) => !taken.some((other) => sameName(other, name)));
	});
	const nameError = $derived(tried && !name.trim() ? m.group_name_missing() : '');
	const myNameError = $derived(tried && !myName.trim() ? m.group_my_name_missing() : '');
	const namesError = $derived.by(() => {
		if (!tried) return '';
		if (!others.length && !invited.length) return m.group_others_missing();
		// A field with several names can't be limited while typing.
		return others.some((n) => n.length > MAX_PERSON_NAME) ? m.group_others_long({ max: MAX_PERSON_NAME }) : '';
	});

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return; // a double tap doesn't create two groups
		failure = '';
		tried = true;
		if (nameError) return focusField('name');
		if (myNameError) return focusField('my-name');
		const wrong = clashes.find((email) => aliasErrors[email]);
		if (wrong) return focusField(`alias-${wrong}`);
		if (namesError) return focusField('names');
		const me = myName.trim();
		saving = true;
		try {
			const id = await createGroup(name.trim(), currency, me, others, invited, { ...picked });
			// The first one you type becomes the default; a particular group's doesn't change it.
			if (!getMyName()) setMyName(me);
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
			<fieldset>
				<legend>{m.group_known()}</legend>
				<p class="small muted">{m.group_known_text()}</p>
				<ul class="list">
					{#each contacts as contact (contact.email)}
						<li>
							<label class="row">
								<input type="checkbox" value={contact.email} bind:group={chosen} />
								<span class="grow">{contact.name}<br /><span class="small muted email">{contact.email}</span></span>
							</label>
							{#if clashes.includes(contact.email)}
								<div class="alias">
									<TextField
										id="alias-{contact.email}"
										label={m.person_repeated()}
										maxlength={MAX_PERSON_NAME}
										error={aliasErrors[contact.email]}
										bind:value={() => aliases[contact.email] ?? contact.name, (value) => (aliases[contact.email] = value)}
									/>
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			</fieldset>
		{/if}
		<TextField
			id="names"
			label={contacts.length ? m.group_others_more() : m.group_others()}
			placeholder={m.group_others_placeholder()}
			error={namesError}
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
	.alias {
		padding: 0 0.82rem 0.82rem;
	}
	.email {
		font-weight: 400;
	}
</style>
