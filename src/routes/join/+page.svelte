<!-- Donde lleva el enlace de invitación: /join#grupo.código -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InstallSteps from '#lib/components/InstallSteps.svelte';
	import InviteCard from '#lib/components/InviteCard.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { suggestInstall } from '#lib/install.svelte.ts';
	import { acceptInvitation, joining, openInvitation, type Invitation } from '#lib/invite-link.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';

	const user = db.cloud.currentUser;
	const [groupId = '', code = ''] = location.hash.slice(1).split('.');
	const group = $derived(resolve('/groups/[id]/[[tab=tab]]', { id: groupId }));

	let invitation = $state.raw<Invitation>();
	/** Sin email: el servidor no los da. */
	const people = $derived<Person[]>((invitation?.people ?? []).map(({ id, name }) => ({ id, name, groupId, createdAt: 0 })));
	let failure = $state('');
	let chosen = $state<Invitation['people'][number]>();
	let entering = $state(false);
	/** Ya está dentro, pero en el navegador del móvil: se le cuenta cómo tener la app. */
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

	// Quien ya está dentro va directo al grupo.
	$effect(() => {
		if (!$user.isLoggedIn || entering) return;
		void db.groups.get(groupId).then((found) => found && openGroup());
	});

	function choose(person: Invitation['people'][number]) {
		failure = '';
		chosen = person;
		if ($user.isLoggedIn) void enter();
		else joining.name = person.name; // abre la ventana del email
	}

	// Al terminar de entrar con el código, sigue solo.
	$effect(() => {
		if ($user.isLoggedIn && joining.name && chosen) void enter();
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
			await load(); // por si alguien ha ocupado ese nombre mientras
			failure = reasonOf(cause);
			chosen = undefined;
			entering = false;
		}
	}
</script>

<main>
	<a class="brand" href={resolve('/')}><span class="logo"><Logo /></span>Divydoo</a>
	{#if invitation}
		<InviteCard
			group={invitation.group}
			{people}
			heading={joined ? m.join_in() : invitation.inviter ? m.join_invites({ name: invitation.inviter }) : m.join_invited()}
			me={joined ? chosen?.id : undefined}
		/>
		{#if joined}
			<InstallSteps group={invitation.group.name} email={$user.email} onnext={openGroup} />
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
							{#if !person.taken}<span class="muted"><Icon name="chevron-right" /></span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="small muted center">{invitation.inviter ? m.join_not_listed({ name: invitation.inviter }) : m.join_not_listed_someone()}</p>
			{#if $user.isLoggedIn}<p class="small muted center">{m.join_as({ email: $user.email ?? '' })}</p>{/if}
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
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		color: inherit;
		font-size: 1.25rem;
		font-weight: 800;
		text-decoration: none;
	}
	.logo {
		width: 1.9rem;
	}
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
