<script lang="ts">
	import '../app.css';
	import { onMount, untrack } from 'svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { leaveIfDeleted } from '#lib/account/account.ts';
	import { confirmation } from '#lib/ui/confirm.svelte.ts';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Login from '#lib/components/account/Login.svelte';
	import SyncStatus from '#lib/components/device/SyncStatus.svelte';
	import Toast from '#lib/components/ui/Toast.svelte';
	import UpdateNotice from '#lib/components/device/UpdateNotice.svelte';
	import { currentUser, db, syncEnabled, watchEmpty } from '#lib/data.ts';
	import { track } from '#lib/stats/events.ts';
	import { watchFailures } from '#lib/stats/failures.ts';
	// From the start, to hear the install prompt even if it arrives before Settings is opened.
	import { installed } from '#lib/device/install.svelte.ts';
	import { linksEnabled } from '#lib/people/invite-link.svelte.ts';
	import { forgetTyping, noticeTyping, watchTaps } from '#lib/device/notice-tap.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { push, pushOffered } from '#lib/device/push.svelte.ts';
	import { changeScreen, reveal } from '#lib/ui/screens.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { animateUnfold } from '#lib/ui/unfold.ts';
	import { watchUpdates } from '#lib/device/update.svelte.ts';
	import { skipAccount } from '#lib/stats/umami.ts';
	import { countVisit } from '#lib/stats/visits.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// With sync, the database doesn't open until it knows who you are. Before that there's nothing to show,
	// and the home screen would be seen for an instant before signing in.
	let ready = $state(false);
	// Opening also "finishes" when signing in is cancelled or fails: the app needs a session to show.
	const allowed = $derived(!syncEnabled || Boolean($currentUser.isLoggedIn));

	const asking = db.cloud.userInteraction;
	// The logo in app.html goes away once there's something to show.
	$effect(() => {
		if (ready || inviting || reading || $asking) untrack(reveal);
	});
	const inviting = $derived(page.route.id === '/join' || page.route.id === '/invitation');
	const reading = $derived(page.route.id === '/privacy');

	onNavigate(changeScreen);
	afterNavigate(({ to }) => {
		forgetTyping();
		// Going back with the phone's gesture leaves it asking about something that's no longer on screen.
		confirmation.cancel();
		countVisit(to?.route.id);
	});

	$effect(() => {
		if ($currentUser.isLoggedIn && $currentUser.email) void skipAccount($currentUser.email).catch(() => {});
	});

	// On arrival and when the language changes.
	$effect(() => {
		getLocale();
		if (pushOffered && ready && allowed) untrack(() => void push.refresh().catch(() => {}));
	});
	// It only asks with no groups: that's how it's left if the account was deleted from another device.
	const empty = watchEmpty();
	$effect(() => {
		if (!linksEnabled || !ready || !$currentUser.isLoggedIn || !$empty || page.route.id?.startsWith('/account')) return;
		const timer = setTimeout(async () => {
			// Offline or with no answer, it'll be checked next time.
			if (!(await leaveIfDeleted().catch(() => false))) return;
			await goto(resolve('/'), { replace: true });
			toast.show(m.account_deleted());
		}, 2000);
		return () => clearTimeout(timer);
	});
	onMount(watchTaps);

	onMount(() => {
		document.documentElement.lang = getLocale(); // for the screen reader and the spell checker
		watchFailures();
		if (installed) track('app-opened');
		watchUpdates();
		db.open()
			.catch((cause) => console.warn('Could not open the database', cause))
			.finally(() => (ready = true));
		// Asks the browser not to delete the data when short of space. It may refuse.
		void navigator.storage?.persist?.();
	});
</script>

<svelte:window onclickcapture={animateUnfold} oninput={noticeTyping} />
<!-- With nobody listening to the taps, Safari doesn't apply the :active styles. -->
<svelte:body ontouchstart={() => {}} />
<svelte:head><title>Divydoo</title></svelte:head>
<UpdateNotice />
<SyncStatus />
<!-- The invitation ones show without a session, because they say what it's about before asking for the email. So does the privacy one. -->
{#if inviting || reading || (ready && allowed)}
	{@render children()}
{/if}
<Toast />
<ConfirmDialog />
<!-- With no session and nothing to ask (after signing out, for instance), it goes back to the welcome screen. -->
{#if !reading}<Login stranded={ready && !allowed && !inviting} />{/if}
