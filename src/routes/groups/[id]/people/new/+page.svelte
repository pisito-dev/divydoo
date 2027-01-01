<!-- Adding people to the group and, if they're going to use the app, inviting them: with the link, the QR code or by email. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AddPerson from '#lib/components/people/AddPerson.svelte';
	import ArchivedNotice from '#lib/components/groups/ArchivedNotice.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import IncludeDialog from '#lib/components/recurring/IncludeDialog.svelte';
	import InviteByEmail from '#lib/components/people/InviteByEmail.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import ShareLink from '#lib/components/people/ShareLink.svelte';
	import ShowQr from '#lib/components/people/ShowQr.svelte';
	import { createCatalog } from '#lib/expenses/category.ts';
	import { confirmAction } from '#lib/ui/confirm.svelte.ts';
	import { cancelInviteCode, currentUser, isAdmin, isMe, syncEnabled, watchGroup } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { repeatsWithout } from '#lib/recurring/include.ts';
	import { linksEnabled } from '#lib/people/invite-link.svelte.ts';
	import { notInvited, present } from '#lib/people/people.ts';
	import { roleOf } from '#lib/people/roles.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	/** Reached from Settings or from the reminder in the expenses, and it goes back to where you were. */
	const back = $derived(resolve('/groups/[id]/[[tab=tab]]', { id, tab: page.url.searchParams.has('settings') ? 'settings' : undefined }));
	const group = $derived($data?.group);
	const people = $derived($data?.people ?? []);
	const missing = $derived(notInvited(people));
	/** Whether anyone is still to join. With everyone in, the link would be useless. */
	const waiting = $derived(present(people).some((person) => !isMe(person, $currentUser.email) && !roleOf(person, $data?.members).entered));

	/** Whoever has just been added, while asking whether they go in the repeating expenses. */
	let joining = $state<Pick<Person, 'id' | 'name'>>();
	function added(person: Pick<Person, 'id' | 'name'>) {
		if (repeatsWithout(person.id, $data?.expenses ?? []).length) joining = person;
		else toast.show(m.person_added({ name: person.name }));
	}

	async function cancelLink() {
		const yes = await confirmAction({
			title: m.link_cancel_title(),
			text: m.link_cancel_text(),
			action: m.link_cancel()
		});
		if (yes) await tryTo(() => cancelInviteCode(id));
	}

	async function invited(count: number) {
		await goto(back, { replace: true });
		toast.show(m.invite_sent({ count }));
	}
</script>

<main>
	<ScreenTitle title={m.people_add()} href={back} {group} />
	{#if group?.archivedAt}
		<ArchivedNotice {group} members={$data?.members} />
	{:else if group && !isAdmin(group, $currentUser.userId, $data?.members)}
		<p>{m.people_only_admin()}</p>
	{:else if group}
		<AddPerson {group} {people} onadd={added} />
		{#if syncEnabled && waiting}
			<h2>{m.action_invite()}</h2>
			{#if linksEnabled}
				<p class="muted">{m.invite_link_text()}</p>
				<div class="link-button">
					<ShareLink {group} class="way"><Icon name="link" />{m.invite_link()}</ShareLink>
					<ShowQr {group} class="way"><Icon name="qr" />{m.invite_qr()}</ShowQr>
				</div>
			{/if}
			{#if missing.length}
				{#if linksEnabled}<h3>{m.invite_by_email()}</h3>{/if}
				<p class="muted">{m.invite_email_text()}</p>
				<InviteByEmail {group} {people} {missing} ondone={invited} />
			{:else}
				<p>{m.invite_all_done()}</p>
			{/if}
			{#if linksEnabled && group.inviteCode}
				<button class="link error cancel" onclick={cancelLink}>{m.link_cancel()}</button>
			{/if}
		{/if}
	{/if}
</main>
{#if joining && group}
	<IncludeDialog
		person={joining}
		{group}
		{people}
		expenses={$data?.expenses ?? []}
		catalog={createCatalog($data?.categories, $data?.expenses)}
		onclose={() => (joining = undefined)}
	/>
{/if}

<style>
	h3 {
		margin: 1.6rem 0 0;
		font-size: 1rem;
	}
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
</style>
