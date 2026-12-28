<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { createGroup, db, watchContacts } from '#lib/data.ts';

	const known = watchContacts();
	const user = db.cloud.currentUser;
	const contacts = $derived(($known ?? []).filter((c) => c.email !== $user.email?.toLowerCase()));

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
		await goto(resolve('/g/[id]', { id }), { replaceState: true });
	}
</script>

<main>
	<a href={resolve('/')}>Grupos</a>
	<h1>Grupo nuevo</h1>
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
			<a class="button" href={resolve('/')}>Cancelar</a>
		</div>
	</form>
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
	.email {
		font-weight: 400;
	}
</style>
