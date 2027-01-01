<!--
	Where the invitation email's button leads: /invitation#the group's realm/email of whoever gets it. The
	invitation is for that email: another one won't get in. Having pressed "Join" is already accepting it, so it
	isn't asked again here.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Brand from '#lib/components/ui/Brand.svelte';
	import InfoRow from '#lib/components/ui/InfoRow.svelte';
	import InstallSteps from '#lib/components/device/InstallSteps.svelte';
	import InviteCard from '#lib/components/people/InviteCard.svelte';
	import Logo from '#lib/components/ui/Logo.svelte';
	import type { Person } from '#lib/db.ts';
	import { currentUser, db, isMe, watchGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { suggestInstall } from '#lib/device/install.svelte.ts';
	import { guestsOf, isGone, joining, openEmailed, type Invitation } from '#lib/people/invite-link.svelte.ts';
	import { logout } from '#lib/account/logout.ts';
	import { emailKey, present } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';

	const [realmId = '', email = ''] = readable(location.hash.slice(1)).split('/');
	const groupId = realmId.replace(/^rlm~/, '');
	const asking = db.cloud.userInteraction;
	const invites = db.cloud.invites;
	const found = watchGroup(groupId);

	/** How long to wait for the invitation or the group to arrive from the server. */
	const PATIENCE = 12_000;
	/** What the server tells before joining. If it doesn't answer, it goes on without it. */
	let preview = $state.raw<Invitation>();
	let gone = $state(false);
	/** It waits a little, so as not to show "a group" and swap it for its name right away. */
	let opening = $state(Boolean(email));
	let failure = $state('');
	let late = $state(false);
	/** The one accepted here: whoever was already in goes straight to the group. */
	let accepted = $state('');
	/** Until Dexie asks for the email there's no knowing whether there's a session. */
	let signedOut = $state(false);

	const openGroup = () => goto(resolve('/groups/[id]/[[tab=tab]]', { id: groupId }), { replace: true });
	const invite = $derived(($invites ?? []).find((i) => i.realmId === realmId && i.invite && !i.accepted && !i.rejected));
	const people = $derived<Person[]>(
		$found?.group ? present($found.people) : guestsOf(preview, groupId)
	);
	const heading = $derived(preview?.inviter ? m.join_invites({ name: preview.inviter }) : m.join_were_invited());
	const stranger = $derived(Boolean($currentUser.isLoggedIn && email && emailKey(email) !== emailKey($currentUser.email)));

	function readable(text: string) {
		try {
			return decodeURIComponent(text);
		} catch {
			return text;
		}
	}

	async function changeAccount() {
		signedOut = await logout();
	}

	onMount(() => {
		joining.active = true;
		if (email)
			openEmailed(groupId, email)
				.then((answer) => (preview = answer))
				.catch((cause) => (gone = isGone(cause)))
				.finally(() => (opening = false));
		const enough = setTimeout(() => (opening = false), 4000);
		void db.open().catch(() => {}).then(() => (signedOut ||= !$currentUser.isLoggedIn));
		return () => {
			clearTimeout(enough);
			joining.active = false;
			joining.email = undefined;
		};
	});

	$effect(() => {
		if ($currentUser.isLoggedIn) signedOut = false;
		else if ($asking?.type === 'email') signedOut = true;
	});
	$effect(() => {
		if (!invite || accepted) return;
		accepted = invite.id!;
		invite.accept().catch((cause) => (failure = reasonOf(cause)));
	});
	$effect(() => {
		if ($currentUser.isLoggedIn && $found?.group && !(accepted && suggestInstall())) void openGroup();
	});
	$effect(() => {
		if (!$currentUser.isLoggedIn) return;
		late = false;
		const timer = setTimeout(() => (late = true), PATIENCE);
		return () => clearTimeout(timer);
	});
</script>

<!-- Another invitation opened in this same tab only changes what goes after the #, and the page stays. -->
<svelte:window onhashchange={() => location.reload()} />

<main>
	<Brand />
	{#if $currentUser.isLoggedIn && $found?.group}
		<InviteCard group={$found.group} {people} heading={m.join_in()} me={people.find((p) => isMe(p, $currentUser.email))?.id} />
		<InstallSteps group={$found.group.name} email={$currentUser.email} onnext={openGroup} />
	{:else if gone || failure || (late && !stranger)}
		<div class="empty">
			<div class="mark"><Logo /></div>
			{#if accepted}
				<h1>{m.invited_almost()}</h1>
				<p role="alert">{failure || m.invited_slow()}</p>
			{:else if !gone && !navigator.onLine}
				<h1>{m.join_failed()}</h1>
				<p role="alert">{m.error_offline()}</p>
			{:else}
				<h1>{m.invited_gone()}</h1>
				<p role="alert">{m.invited_gone_text()}</p>
			{/if}
			<a class="button" href={resolve('/')}>{$currentUser.isLoggedIn ? m.go_groups() : m.go_app()}</a>
		</div>
	{:else if opening}
		<p class="center muted" role="status">{m.join_opening()}</p>
	{:else}
		<InviteCard group={preview?.group ?? { name: m.join_a_group() }} {people} {heading} />
		{#if signedOut}
			<h2>{m.invited_enter()}</h2>
			{#if email}
				<ul class="list">
					<InfoRow icon="mail" text={m.invited_code_here()}>{email}</InfoRow>
				</ul>
			{/if}
			<button class="primary wide" disabled={joining.sending} onclick={() => (joining.email = email)}>
				{joining.sending ? m.invited_sending() : email ? m.invited_send() : m.invited_enter_email()}
			</button>
			<p class="small muted center">
				{email ? m.invited_no_passwords() : m.invited_which_email()}
			</p>
		{:else if stranger && !accepted}
			<h2>{m.invited_other()}</h2>
			<ul class="list">
				<InfoRow icon="mail" text={m.invited_for_this()}>{email}</InfoRow>
				<InfoRow icon="user" text={m.invited_your_account()}>{$currentUser.email}</InfoRow>
			</ul>
			<button class="primary wide" onclick={changeAccount}>{m.invited_change()}</button>
			<a class="button wide" href={resolve('/')}>{m.invited_keep()}</a>
		{:else}
			<p class="center muted" role="status">{m.join_entering()}</p>
		{/if}
	{/if}
</main>

<style>
	.wide {
		margin-top: 0.8rem;
	}
	.center {
		margin-top: 0.9rem;
		text-align: center;
	}
</style>
