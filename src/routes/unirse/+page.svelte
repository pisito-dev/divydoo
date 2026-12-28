<!-- Donde lleva el enlace de invitación: /unirse#grupo.código -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Avatar from '#lib/components/Avatar.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db } from '#lib/data.ts';
	import type { Person } from '#lib/db.ts';
	import { acceptInvitation, joining, openInvitation, type Invitation } from '#lib/invite-link.svelte.ts';
	import { groupLook } from '#lib/look.ts';

	const user = db.cloud.currentUser;
	const [groupId = '', code = ''] = location.hash.slice(1).split('.');
	const group = $derived(resolve('/g/[id]', { id: groupId }));

	let invitation = $state.raw<Invitation>();
	/** Sin email: el servidor no los da. */
	const people = $derived<Person[]>((invitation?.people ?? []).map(({ id, name }) => ({ id, name, groupId, createdAt: 0 })));
	let failure = $state('');
	let chosen = $state<Invitation['people'][number]>();
	let entering = $state(false);

	async function load() {
		failure = '';
		try {
			invitation = await openInvitation(groupId, code);
		} catch (cause) {
			failure = cause instanceof Error ? cause.message : String(cause);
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
		void db.groups.get(groupId).then((found) => found && goto(group, { replace: true }));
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
			await goto(group, { replace: true });
		} catch (cause) {
			await load(); // por si alguien ha ocupado ese nombre mientras
			failure = cause instanceof Error ? cause.message : String(cause);
			chosen = undefined;
			entering = false;
		}
	}
</script>

<main>
	<a class="brand" href={resolve('/')}><span class="logo"><Logo /></span>Divydoo</a>
	{#if invitation}
		<div class="group">
			<span class="tile-big"><CategoryTile category={groupLook(invitation.group)} /></span>
			<p class="muted">{invitation.inviter ? `${invitation.inviter} te invita a` : 'Te invitan a'}</p>
			<h1>{invitation.group.name}</h1>
		</div>
		{#if entering}
			<p class="center" role="status">Entrando como {chosen?.name}…</p>
		{:else}
			<h2>¿Quién eres?</h2>
			{#if failure}<p class="error" role="alert">{failure}</p>{/if}
			<ul class="list">
				{#each invitation.people as person, i (person.id)}
					<li>
						<button class="row" disabled={person.taken} onclick={() => choose(person)}>
							<Avatar person={people[i]} {people} />
							<span class="grow">{person.name}{#if person.taken}<span class="sub">Ya está dentro</span>{/if}</span>
							{#if !person.taken}<span class="muted"><Icon name="chevron-right" /></span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="small muted center">¿No sales? Pide a {invitation.inviter || 'quien te invitó'} que te añada.</p>
			{#if $user.isLoggedIn}<p class="small muted center">Entrarás como {$user.email}.</p>{/if}
		{/if}
	{:else if failure}
		<div class="group">
			<h1>No se ha podido abrir</h1>
			<p class="muted" role="alert">{failure}</p>
			<button onclick={load}>Probar otra vez</button>
		</div>
	{:else}
		<p class="center muted" role="status">Abriendo la invitación…</p>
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
	.tile-big {
		zoom: 1.5;
	}
	.center {
		margin-top: 1rem;
		text-align: center;
	}
	button:disabled {
		opacity: 0.55;
	}
</style>
