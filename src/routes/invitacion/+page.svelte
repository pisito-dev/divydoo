<!--
	Donde lleva el botón del email de invitación: /invitacion#realm del grupo.
	Haber pulsado «Unirme» ya es aceptar: aquí no se pregunta otra vez.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import InstallSteps from '#lib/components/InstallSteps.svelte';
	import InviteCard from '#lib/components/InviteCard.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { suggestInstall } from '#lib/install.svelte.ts';
	import { present } from '#lib/people.ts';

	const realmId = decodeURIComponent(location.hash.slice(1));
	const groupId = realmId.replace(/^rlm~/, '');
	const user = db.cloud.currentUser;
	const invites = db.cloud.invites;
	const found = watchGroup(groupId);

	/** Lo que se espera a que la invitación o el grupo lleguen del servidor. */
	const PATIENCE = 12_000;
	let failure = $state('');
	let late = $state(false);
	/** La que se ha aceptado aquí: quien ya estaba dentro va directo al grupo. */
	let accepted = $state('');

	const openGroup = () => goto(resolve('/g/[id]', { id: groupId }), { replace: true });
	const invite = $derived(($invites ?? []).find((i) => i.realmId === realmId && i.invite && !i.accepted && !i.rejected));
	const people = $derived(present($found?.people ?? []));

	$effect(() => {
		if (!invite || accepted) return;
		accepted = invite.id!;
		invite.accept().catch((cause) => (failure = reasonOf(cause)));
	});
	$effect(() => {
		if ($found?.group && !(accepted && suggestInstall())) void openGroup();
	});
	$effect(() => {
		const timer = setTimeout(() => (late = true), PATIENCE);
		return () => clearTimeout(timer);
	});
</script>

<main>
	<a class="brand" href={resolve('/')}><span class="logo"><Logo /></span>Divydoo</a>
	{#if $found?.group}
		<InviteCard group={$found.group} {people} heading="Ya estás en" me={people.find((p) => isMe(p, $user.email))?.id} />
		<InstallSteps group={$found.group.name} email={$user.email} onnext={openGroup} />
	{:else if failure || late}
		<div class="empty">
			<div class="mark"><Logo /></div>
			<h1>{accepted ? 'Aún no ha llegado el grupo' : 'No encuentro la invitación'}</h1>
			{#if failure}
				<p role="alert">{failure}</p>
			{:else if accepted}
				<p role="alert">Ya estás dentro, pero está tardando en cargar. Comprueba que tienes internet.</p>
			{:else}
				<p role="alert">Has entrado como {$user.email}. Tiene que ser el email donde te llegó la invitación.</p>
			{/if}
			<a class="button" href={resolve('/')}>Ir a mis grupos</a>
		</div>
	{:else}
		<p class="center muted" role="status">Entrando en el grupo…</p>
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
	.center {
		margin-top: 2rem;
		text-align: center;
	}
</style>
