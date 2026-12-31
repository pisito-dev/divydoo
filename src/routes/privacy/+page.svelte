<!-- Qué se guarda y quién lo ve. Se lee también sin sesión. Si cambia algo de esto en el código, hay que cambiarlo aquí. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import BackLink from '#lib/components/BackLink.svelte';
	import Rich from '#lib/components/Rich.svelte';
	import { db, syncEnabled } from '#lib/data.ts';
	import { locale } from '#lib/locale.svelte.ts';
	import { CONTACT } from '#lib/contact.ts';
	import { m } from '#lib/paraglide/messages.js';

	const UPDATED = new Date(2026, 11, 31);

	const user = db.cloud.currentUser;
	const inside = $derived(!syncEnabled || Boolean($user.isLoggedIn));
	const sections = $derived([
		{ title: m.privacy_saved(), items: [m.privacy_saved_account(), m.privacy_saved_groups(), m.privacy_saved_invited(), m.privacy_saved_devices(), m.privacy_saved_visits(), m.privacy_saved_failures()] },
		{ title: m.privacy_why(), items: [m.privacy_why_contract(), m.privacy_why_consent(), m.privacy_why_interest(), m.privacy_why_nothing()] },
		{ title: m.privacy_seen(), items: [m.privacy_seen_group(), m.privacy_seen_us()] },
		{ title: m.privacy_where(), items: [m.privacy_where_dexie(), m.privacy_where_vercel(), m.privacy_where_fastmail(), m.privacy_where_push(), m.privacy_where_gravatar()] },
		{ title: m.privacy_browser(), text: m.privacy_browser_text() },
		{ title: m.privacy_delete(), items: [m.privacy_delete_account(), m.privacy_delete_groups(), m.privacy_delete_backups(), m.privacy_delete_email()] },
		{ title: m.privacy_rights(), text: m.privacy_rights_text() }
	]);
</script>

<main>
	{#if inside}<BackLink href={resolve('/account')} label={m.account_title()} />{:else}<BackLink href={resolve('/')} label="Divydoo" />{/if}
	<h1>{m.privacy()}</h1>
	<p class="small muted">{m.privacy_updated({ date: UPDATED.toLocaleDateString(locale(), { dateStyle: 'long' }) })}</p>
	<p>{m.privacy_intro()}</p>
	{#each sections as { title, text, items } (title)}
		<h2>{title}</h2>
		{#if text}<p>{text}</p>{/if}
		{#if items}<ul>{#each items as item (item)}<li><Rich text={item} /></li>{/each}</ul>{/if}
	{/each}
	<h2>{m.privacy_who()}</h2>
	<p>{m.privacy_who_text()} <a href="mailto:{CONTACT}">{CONTACT}</a>.</p>
</main>

<style>
	ul {
		display: grid;
		gap: 0.6rem;
		margin: 0;
		padding-left: 1.2rem;
	}
	h2 {
		font-size: 1.2rem;
	}
</style>
