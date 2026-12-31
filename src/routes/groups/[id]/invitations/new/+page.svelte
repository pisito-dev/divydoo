<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AddPerson from '#lib/components/AddPerson.svelte';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import IncludeDialog from '#lib/components/IncludeDialog.svelte';
	import ShareLink from '#lib/components/ShareLink.svelte';
	import ShowQr from '#lib/components/ShowQr.svelte';
	import { createCatalog } from '#lib/category.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { cancelInviteCode, db, inviteAll, isAdmin, isMe, watchGroup } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { repeatsWithout } from '#lib/include.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { emailErrors, notInvited, present } from '#lib/people.ts';
	import { roleOf } from '#lib/roles.ts';
	import { closeReminder } from '#lib/reminder.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const back = $derived(resolve('/groups/[id]/[[tab=tab]]', { id }));
	const people = $derived($data?.people ?? []);
	const missing = $derived(notInvited(people));
	/** Nadie de la lista puede entrar ya con el enlace: no serviría de nada. */
	const full = $derived(present(people).every((person) => isMe(person, $user.email) || roleOf(person, $data?.members).entered));
	/** Quien se acaba de añadir, mientras se pregunta si va en los gastos que se repiten. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	const added = (person: Pick<Person, 'id' | 'name'>) => {
		if (repeatsWithout(person.id, $data?.expenses ?? []).length) joining = person;
	};

	/** Por id de persona. */
	let emails = $state<Record<string, string>>({});
	let tried = $state(false);
	let sending = $state(false);
	let failure = $state('');

	const filled = $derived(missing.filter((p) => emails[p.id]?.trim()));
	const errors = $derived(tried ? emailErrors(emails, people) : {});

	async function cancelLink() {
		const yes = await confirmAction({
			title: m.link_cancel_title(),
			text: m.link_cancel_text(),
			action: m.link_cancel()
		});
		if (yes) await tryTo(() => cancelInviteCode(id));
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		const group = $data?.group;
		if (!group || sending) return;
		failure = '';
		tried = true;
		if (!filled.length) {
			failure = m.invite_missing();
			return focusField(`email-${missing[0].id}`);
		}
		const wrong = filled.find((p) => errors[p.id]);
		if (wrong) return focusField(`email-${wrong.id}`);
		sending = true;
		const count = filled.length;
		const rest = missing.filter((p) => !filled.includes(p)).map((p) => p.id);
		try {
			await inviteAll(group, filled.map((person) => ({ person, email: emails[person.id] })));
			// A quien se ha dejado vacío no hay que recordarlo.
			closeReminder(id, rest);
			await goto(back, { replace: true });
			toast.show(m.invite_sent({ count }));
		} catch (cause) {
			failure = m.invite_failed({ reason: reasonOf(cause) });
		} finally {
			sending = false;
		}
	}
</script>

<main>
	<BackLink href={back} group={$data?.group} />
	<h1>{m.reminder_title()}</h1>
	{#if $data?.group?.archivedAt}
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && !isAdmin($data.group, $user.userId, $data.members)}
		<p>{m.invite_only_admin()}</p>
	{:else if $data?.group && linksEnabled && full}
		<p>{m.invite_full()}</p>
		<AddPerson group={$data.group} {people} onadd={added} />
	{:else if $data?.group}
		{#if linksEnabled}
			<p class="muted">{m.invite_link_text()}</p>
			<div class="link-button">
				<ShareLink group={$data.group} class="way"><Icon name="link" />{m.invite_link()}</ShareLink>
				<ShowQr group={$data.group} class="way"><Icon name="qr" />{m.invite_qr()}</ShowQr>
			</div>
			{#if missing.length}<h2>{m.invite_by_email()}</h2>{/if}
		{/if}
		{#if missing.length}
			<p class="muted">{m.invite_email_text()}</p>
			<form novalidate onsubmit={send}>
				<ul class="list">
					{#each missing as person (person.id)}
						<li class="person">
							<Avatar {person} {people} />
							<div class="field">
								<label for="email-{person.id}">{person.name}</label>
								<input
									id="email-{person.id}"
									type="email"
									autocomplete="off"
									placeholder={m.field_email()}
									aria-invalid={Boolean(errors[person.id])}
									aria-describedby="email-{person.id}-error"
									bind:value={() => emails[person.id] ?? '', (value) => { emails[person.id] = value; failure = ''; }}
								/>
								<FieldError id="email-{person.id}-error" text={errors[person.id] ?? ''} />
							</div>
						</li>
					{/each}
				</ul>
				{#if failure}<p class="error" role="alert">{failure}</p>{/if}
				<button class="primary wide" disabled={sending}>{filled.length > 1 ? m.invite_send_many({ count: filled.length }) : m.invite_send()}</button>
			</form>
		{:else}
			<p>{m.invite_all_done()}</p>
		{/if}
		{#if linksEnabled && $data.group.inviteCode}
			<button class="link error cancel" onclick={cancelLink}>{m.link_cancel()}</button>
		{/if}
	{/if}
</main>
{#if joining && $data?.group}
	<IncludeDialog
		person={joining}
		group={$data.group}
		{people}
		expenses={$data.expenses}
		catalog={createCatalog($data.categories, $data.expenses)}
		onclose={() => (joining = undefined)}
	/>
{/if}

<style>
	.link-button {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}
	.link-button :global(.way) {
		flex: 1;
		flex-direction: column;
		gap: 0.25rem;
		min-height: 4.4rem;
	}
	.cancel {
		display: flex;
		margin: 1rem auto 0;
	}
	.person {
		display: flex;
		gap: 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.person .field {
		flex: 1;
		min-width: 0;
	}
	.person :global(.field input) {
		width: 100%;
	}
	p.error {
		margin: 0;
	}
</style>
