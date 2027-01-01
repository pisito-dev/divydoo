<!-- Where the invitation link leads: /join#group.code -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Arrow from '#lib/components/ui/Arrow.svelte';
	import Avatar from '#lib/components/people/Avatar.svelte';
	import Brand from '#lib/components/ui/Brand.svelte';
	import InstallSteps from '#lib/components/device/InstallSteps.svelte';
	import InviteCard from '#lib/components/people/InviteCard.svelte';
	import { currentUser, getGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { suggestInstall } from '#lib/device/install.svelte.ts';
	import { acceptInvitation, guestsOf, joining, openInvitation, type Invitation } from '#lib/people/invite-link.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';

	const [groupId = '', code = ''] = location.hash.slice(1).split('.');
	const group = $derived(resolve('/groups/[id]/[[tab=tab]]', { id: groupId }));

	let invitation = $state.raw<Invitation>();
	const people = $derived(guestsOf(invitation, groupId));
	let failure = $state('');
	let chosen = $state<Invitation['people'][number]>();
	let entering = $state(false);
	/** Already in, but in the phone's browser: they're told how to get the app. */
	let joined = $state(false);
	const openGroup = () => goto(group, { replace: true });

	async function load() {
		failure = '';
		try {
			invitation = await openInvitation(groupId, code);
		} catch (cause) {
			failure = reasonOf(cause);
		}
	}

	onMount(() => {
		joining.active = true;
		void load();
		return () => {
			joining.active = false;
			joining.name = '';
		};
	});

	// Whoever is already in goes straight to the group.
	$effect(() => {
		if (!$currentUser.isLoggedIn || entering) return;
		void getGroup(groupId).then((found) => found && openGroup());
	});

	function choose(person: Invitation['people'][number]) {
		failure = '';
		chosen = person;
		if ($currentUser.isLoggedIn) void enter();
		else joining.name = person.name; // opens the email dialog
	}

	// After signing in with the code, it carries on by itself.
	$effect(() => {
		if ($currentUser.isLoggedIn && joining.name && chosen) void enter();
	});

	async function enter() {
		if (!chosen || entering) return;
		entering = true;
		joining.name = '';
		try {
			await acceptInvitation(groupId, code, chosen.id);
			if (suggestInstall()) joined = true;
			else await openGroup();
		} catch (cause) {
			await load(); // in case someone has taken that name in the meantime
			failure = reasonOf(cause);
			chosen = undefined;
			entering = false;
		}
	}
</script>

<!-- Another link opened in this same tab only changes what goes after the #, and the page stays. -->
<svelte:window onhashchange={() => location.reload()} />

<main>
	<Brand />
	{#if invitation}
		<InviteCard
			group={invitation.group}
			{people}
			heading={joined ? m.join_in() : invitation.inviter ? m.join_invites({ name: invitation.inviter }) : m.join_invited()}
			me={joined ? chosen?.id : undefined}
		/>
		{#if joined}
			<InstallSteps group={invitation.group.name} email={$currentUser.email} onnext={openGroup} />
		{:else if entering}
			<p class="center" role="status">{m.join_entering_as({ name: chosen?.name ?? '' })}</p>
		{:else}
			<h2>{m.join_who()}</h2>
			{#if failure}<p class="error" role="alert">{failure}</p>{/if}
			<ul class="list">
				{#each invitation.people as person, i (person.id)}
					<li>
						<button class="row" disabled={person.taken} onclick={() => choose(person)}>
							<Avatar person={people[i]} {people} />
							<span class="grow">{person.name}{#if person.taken}<span class="sub">{m.join_taken()}</span>{/if}</span>
							{#if !person.taken}<Arrow go />{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="small muted center">{invitation.inviter ? m.join_not_listed({ name: invitation.inviter }) : m.join_not_listed_someone()}</p>
			{#if $currentUser.isLoggedIn}<p class="small muted center">{m.join_as({ email: $currentUser.email ?? '' })}</p>{/if}
		{/if}
	{:else if failure}
		<div class="group">
			<h1>{m.join_failed()}</h1>
			<p class="muted" role="alert">{failure}</p>
			<button onclick={load}>{m.join_retry()}</button>
		</div>
	{:else}
		<p class="center muted" role="status">{m.join_opening()}</p>
	{/if}
</main>

<style>
	.group {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		margin: 2.2rem 0 1.6rem;
		text-align: center;
	}
	.group p,
	.group h1 {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.group button {
		margin-top: 1rem;
	}
	.center {
		margin-top: 1rem;
		text-align: center;
	}
	button:disabled {
		opacity: 0.55;
	}
</style>
