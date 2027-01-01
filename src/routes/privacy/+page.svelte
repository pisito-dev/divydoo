<!-- What's stored and who sees it. It can be read without a session too. If any of this changes in the code, it has to be changed here. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import Rich from '#lib/components/ui/Rich.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import { currentUser, syncEnabled } from '#lib/data.ts';
	import { locale } from '#lib/common/locale.svelte.ts';
	import { CONTACT } from '#lib/common/contact.ts';
	import { m } from '#lib/paraglide/messages.js';

	const UPDATED = new Date(2026, 11, 31);

	const inside = $derived(!syncEnabled || Boolean($currentUser.isLoggedIn));
	const sections = $derived([
		{ title: m.privacy_saved(), items: [m.privacy_saved_account(), m.privacy_saved_groups(), m.privacy_saved_invited(), m.privacy_saved_devices(), m.privacy_saved_visits(), m.privacy_saved_failures()] },
		{ title: m.privacy_why(), items: [m.privacy_why_contract(), m.privacy_why_consent(), m.privacy_why_interest(), m.privacy_why_nothing()] },
		{ title: m.privacy_seen(), items: [m.privacy_seen_group(), m.privacy_seen_us()] },
		{ title: m.privacy_where(), items: [m.privacy_where_dexie(), m.privacy_where_resend(), m.privacy_where_vercel(), m.privacy_where_push(), m.privacy_where_gravatar()] },
		{ title: m.privacy_browser(), text: m.privacy_browser_text() },
		{ title: m.privacy_delete(), items: [m.privacy_delete_account(), m.privacy_delete_groups(), m.privacy_delete_backups(), m.privacy_delete_email()] },
		{ title: m.privacy_rights(), text: m.privacy_rights_text() }
	]);
</script>

<main>
	<ScreenTitle title={m.privacy()} href={inside ? resolve('/account') : resolve('/')} label={inside ? m.account_title() : 'Divydoo'} />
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
