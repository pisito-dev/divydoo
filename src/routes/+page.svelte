<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { createGroup, db, syncEnabled, watchContacts, watchGroups } from '#lib/data.ts';

	const groups = watchGroups();
	const known = watchContacts();
	const invites = db.cloud.invites;
	const user = db.cloud.currentUser;
	const contacts = $derived(($known ?? []).filter((c) => c.email !== $user.email?.toLowerCase()));
	const active = $derived(($groups ?? []).filter((g) => !g.archivedAt));
	const archived = $derived(($groups ?? []).filter((g) => g.archivedAt));

	const installed =
		matchMedia('(display-mode: standalone)').matches ||
		('standalone' in navigator && navigator.standalone === true);

	let creating = $state(false);
	let name = $state('');
	let currency = $state('EUR');
	let myName = $state(localStorage.getItem('my-name') ?? '');
	let names = $state('');
	let chosen = $state<string[]>([]);
	let error = $state('');

	async function create(event: SubmitEvent) {
		event.preventDefault();
		const people = [...new Set(names.split(/[,\n]/).map((n) => n.trim()).filter(Boolean))];
		if (!name.trim()) return (error = 'Ponle un nombre al grupo.');
		const me = myName.trim();
		if (!me) return (error = 'Escribe tu nombre.');
		const invited = contacts.filter((c) => chosen.includes(c.email));
		const taken = [me, ...invited.map((c) => c.name)].map((n) => n.toLowerCase());
		const others = people.filter((n) => !taken.includes(n.toLowerCase()));
		if (!others.length && !invited.length) return (error = 'Escribe al menos a otra persona.');
		const id = await createGroup(name.trim(), currency, me, others, invited);
		localStorage.setItem('my-name', me);
		await goto(resolve('/g/[id]', { id }));
	}
</script>

<main>
	<h1>Divydoo</h1>

	{#if !installed}
		<p class="small muted">
			Añádela a la pantalla de inicio para usarla sin conexión y que el navegador no limpie los datos.
		</p>
	{/if}

	{#each ($invites ?? []).filter((i) => i.invite && !i.accepted && !i.rejected) as invite (invite.id)}
		<section class="invite">
			<p><strong>{invite.invitedBy?.name ?? 'Alguien'}</strong> te invita a <strong>{invite.realm?.name ?? 'un grupo'}</strong></p>
			<div class="actions">
				<button class="primary" onclick={() => invite.accept()}>Unirme</button>
				<button onclick={() => invite.reject()}>Rechazar</button>
			</div>
		</section>
	{/each}

	{#if $groups}
		{#if active.length}
			<h2>Grupos</h2>
			<ul class="list">
				{#each active as group (group.id)}
					<li><a class="row" href={resolve('/g/[id]', { id: group.id })}><strong class="grow">{group.name}</strong><span class="muted">{group.currency}</span></a></li>
				{/each}
			</ul>
		{:else if !creating}
			<p>Crea un grupo y ve apuntando quién paga qué.</p>
		{/if}

		{#if creating}
			<h2>Grupo nuevo</h2>
			<form onsubmit={create}>
				<div class="field">
					<label for="name">Nombre del grupo</label>
					<input id="name" autocomplete="off" placeholder="Cenas de los jueves" bind:value={name} />
				</div>
				<div class="field">
					<label for="my-name">Tu nombre</label>
					<input id="my-name" autocomplete="given-name" bind:value={myName} />
				</div>
				{#if contacts.length}
					<fieldset>
						<legend>Gente de tus grupos</legend>
						<p class="small muted">Se les envía una invitación al crear el grupo.</p>
						<ul class="list">
							{#each contacts as contact (contact.email)}
								<li>
									<label class="row">
										<input type="checkbox" value={contact.email} bind:group={chosen} />
										<span class="grow">{contact.name}<br /><span class="small muted email">{contact.email}</span></span>
									</label>
								</li>
							{/each}
						</ul>
					</fieldset>
				{/if}
				<div class="field">
					<label for="names">{contacts.length ? 'Alguien más, separado por comas' : 'Otras personas, separadas por comas'}</label>
					<input id="names" autocomplete="off" placeholder="Bea, Carla" bind:value={names} />
				</div>
				<div class="field">
					<label for="currency">Moneda</label>
					<select id="currency" bind:value={currency}>
						{#each ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'EGP', 'MAD'] as code}<option>{code}</option>{/each}
					</select>
				</div>
				{#if error}<p class="error" role="alert">{error}</p>{/if}
				<div class="actions">
					<button class="primary">Crear grupo</button>
					<button type="button" onclick={() => (creating = false)}>Cancelar</button>
				</div>
			</form>
		{:else}
			<div class="dock"><button class="primary" onclick={() => (creating = true)}>Crear grupo</button></div>
		{/if}

		{#if archived.length}
			<details>
				<summary>Archivados ({archived.length})</summary>
				<ul class="list">
					{#each archived as group (group.id)}
						<li><a class="row" href={resolve('/g/[id]', { id: group.id })}>{group.name}</a></li>
					{/each}
				</ul>
			</details>
		{/if}
	{/if}

	{#if syncEnabled && $user?.isLoggedIn}
		<p class="small muted">
			{$user.email}
			<button class="link small" onclick={() => db.cloud.logout()}>Cerrar sesión</button>
		</p>
	{/if}
</main>

<style>
	.invite {
		margin: 1rem 0;
		padding: 0.6rem 1rem 1rem;
		background: var(--surface);
		border: 2px solid var(--brand);
		border-radius: var(--radius);
	}
	.email {
		font-weight: 400;
	}
	details {
		margin-top: 1.5rem;
	}
</style>
