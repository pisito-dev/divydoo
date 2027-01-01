# Divydoo

Shared expenses among friends, at home or wherever. A PWA built with SvelteKit, Dexie and Dexie Cloud.

## Getting started

Requires Node 22 or later.

```sh
npm install
npm run dev
```

With nothing configured it runs in **local mode**, without sign-in or sync. That is only for development and testing: the data stays in that browser and `npm run backup` does not copy it.

## Turning sync on

```sh
npx dexie-cloud create          # or: npx dexie-cloud connect <url> if you already have a database
npx dexie-cloud whitelist http://localhost:5173
cp .env.example .env            # and paste the URL found in dexie-cloud.json
```

`dexie-cloud.key` is secret and listed in `.gitignore`. Don't commit it.

There are no passwords: people sign in with a code sent by email.

## Deploying to Vercel

- The command, the folder and the routes are in `vercel.json`. The only thing missing is the `VITE_DEXIE_CLOUD_URL` variable: without it, the build fails on Vercel.
- Allow the domain: `npx dexie-cloud whitelist https://your-domain`, with no trailing slash.

**Inviting with a link** and letting people **delete their account** take two more variables, `DEXIE_CLOUD_CLIENT_ID` and `DEXIE_CLOUD_CLIENT_SECRET`, found in `dexie-cloud.key`. They give access to the whole database, so only the functions in `api/` use them, on the server. Without them the app works just the same, and invitations go by email only.

**Repeating expenses** need one more to be added on their own, `CRON_SECRET`: a long random string (`openssl rand -hex 32`). Vercel uses it to call `api/repeat.js` every hour, following `schedules` in `vercel.json`. Without all three, the option is not shown. Variables are read at deploy time: after adding it, deploy again.

**Expenses in another currency** need `OPENEXCHANGERATES_APP_ID`, the App ID of a free [openexchangerates.org](https://openexchangerates.org/signup/free) account, on top of the three above. `api/rates.js` fetches the rates once an hour and stores them where every phone reads them. The free plan allows 1000 requests a month, and one an hour never goes over 744. Without it, the amount in the group's currency has to be typed by hand.

For **notifications** on phones and desktops:

1. `npx web-push generate-vapid-keys` gives two keys: they go in `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. If they change, everyone has to turn notifications on again.
2. In the Dexie Cloud panel, under **Web Hooks**, add one to `https://your-domain/api/notify`, with the `expenses`, `payments` and `members` tables and the `upsert` operation. Its key goes in `DEXIE_WEBHOOK_SECRET`.

Without the public key, the option is not shown. On iPhone they only work with the app on the home screen.

To get an **email when something fails** on the server, or when one of the hourly jobs stops: `ALERT_EMAIL`, who gets it; `SMTP_USER`, your Fastmail user, and `SMTP_PASSWORD`, an app password allowed to use SMTP. One is also sent if more than 30 email invitations go out in a day. You get one a day per issue at most. With all three in `.env`, `npm run alert` sends a test one.

If signing in shows "Couldn't connect" and the browser console mentions CORS, that address almost certainly hasn't been allowed. Each one counts separately: `localhost`, the production domain and every preview.

## Languages

The texts live in `messages/`, one file per language, and the code uses them as `m.key()` ([Paraglide](https://paraglidejs.com)). A key missing in one language falls back to English. To add another: its file, its code in `project.inlang/settings.json`, and its name and format in `src/lib/common/locale.svelte.ts`. They are generated into `src/lib/paraglide` on start and on build, and also with `npm run messages`.

The language is the system's, or the one picked in "Your account". The parts in `**bold**` are rendered by `Rich.svelte`.

## Emails

The invitation and the sign-in code are in `dexie-cloud/email-templates`. Publishing them takes a paid Dexie Cloud plan and your own SMTP server, set up in its panel. They go to the database in `dexie-cloud.json`, so it has to be done for each one:

```bash
npx dexie-cloud templates test-send invite --to you@email   # or: otp
npx dexie-cloud templates push
```

The button in the invitation opens `/invitation` at the address written in `invite-body-html` and `invite-body-txt`: if the domain changes, change it there and publish them again.

The invitation is in the language of whoever sends it. The code is in English: when it's requested, the language isn't known yet.

They leave out the group's and the sender's names on purpose: anyone can write those, and they could be used to send spam.

## Installing it on a phone

From the published version:

- **iPhone:** in Safari, Share → Add to Home Screen. Sign in inside the installed app: it doesn't usually share the session with Safari.
- **Android:** in Chrome, menu → Install app.

The **Your account** screen installs it with one tap where the browser allows it, and shows the steps where it doesn't.

Offline mode only works with the built version and over HTTPS (or on localhost).

After a deploy, open apps download the new version and show **Update**.

## Commands

- `npm test`: splits, balances, amounts and data. They run without a server, even if `.env` has a URL.
- `npm run check`: types.
- `npm run repeat`: adds the repeating expenses that are due to the database in `.env`, like the hourly job does. With a date (`npm run repeat 2027-02-01`) it acts as if it were that day.
- `npm run rates`: stores the exchange rates in the database in `.env`, like the hourly job does. `npm run dev` already does it on start. It spends the same requests as the published app, so it's capped at 100 a month, and never more than one an hour.
- `npm run backup`: copies the database in `BACKUP_URL`, from `.env`, which is the published one, into `backups/`, and keeps the last 8. With `-- --install` the Mac does it by itself every week, and `-- --uninstall` stops it. To restore one, `npx dexie-cloud import copy.zip` writes to the database in `dexie-cloud.json`: deleted things come back and changes are undone, leaving alone whatever is newer than the copy. Turn the Web Hook off in the Dexie Cloud panel first, or people will get a notification for every expense.

## Decisions

- **Money as integers** (cents). An expense's total is the sum of its parts, so two simultaneous edits can't throw it off.
- **Balances are computed**, never stored.
- **Deleting is final**, so everything destructive asks for confirmation with `confirmAction`. Getting something back means going to the copy made by `npm run backup`.
- **Sharing**: the first invitation moves the group to a realm of its own. Whoever created the group can name admins. Admins add and remove people, invite and archive; only the creator can delete it. An archived group is read-only. Everyone else can only add expenses, record payments and leave the group.
- **Categories**: worked out from the title and from earlier choices in the group (`src/lib/expenses/category.ts`). Each group can create its own, and is offered the ones from your other groups: using one copies it, so whatever happens to it in one group doesn't affect the rest.
- **Repeating expenses**: the last one in the series carries the repetition. An hourly job (`api/repeat.js`) adds a copy and hands it over. When the amount, who pays or the split of the last one changes, the app asks whether it's for that one, for the following ones or for both: what only affects the following ones goes in `repeat.then`. If that change is made offline and arrives once some have already been added, the job passes it on to the ones nobody has touched (`forNext`). When someone joins, the app asks which ones should include them from the next one on. If someone leaves the group, it goes on among those who stay. If they were the one paying, it waits until someone else is picked to pay the following ones, and if there's nobody left to share it with, it stops. In both cases the app says so in the list. In an archived group the dates are skipped. The day starts in the time zone of whoever set the repetition (`repeat.zone`).
- **Currencies**: the legal tender ones, with their countries for searching (`src/lib/money/currencies.ts`). The browser provides the names, but the decimals are fixed in `src/lib/money/money.ts` because browsers don't all use the same ones.
- **Expenses in another currency**: the parts are always stored in the group's, so balances don't change. What was actually paid is kept apart, in `original`, with that day's rate (`src/lib/money/rates.ts`): editing doesn't recompute it. The rate can be corrected by hand. Repeating ones are always in the group's currency.
- **Searching**: the magnifier shows up in groups, and in their past years, with 10 expenses or more. It searches the title, the note, the category and who paid as you type (`src/lib/expenses/search.ts`). The screen opens with `?search`.
- **Past years**: each has its own screen (`/groups/[id]/years/[year]`), so the group's stays short.
- **Photos**: if someone's email has a Gravatar, that photo replaces their initials (`src/lib/people/gravatar.ts`). Gravatar gets a hash of the email.
- **Invitation link**: `/join#group.code`. Whoever opens it picks their name, signs in with their email, and `api/invite.js` lets them in. It can also be shown as a QR code, drawn on the phone. It's cancelled from the screen for adding people, and also when someone's access is removed.
- **Group icon and color**: worked out from its name (`src/lib/groups/look.ts`) until the admin picks others.
- **People and users are different things**: you can add someone who doesn't use the app. Inviting them ties their name to their email: when they join, the app already knows who they are and keeps their expenses and balance. The group reminds the admin if anyone is still to be invited.
- **Welcome and sign-in** (`Login.svelte`): the sample group uses the same components as a real one, so it changes along with them. Dexie Cloud's messages come in English and are translated there by their code.
- **Your account** (`/account`: your default name, notifications, theme, language, installing and signing out): on the button at the top right of the groups screen. Deleting it is at `/account/delete`, and takes typing its email. Deleting a shared group works the same way at `/groups/[id]/delete`, with its name (`TypeToConfirm.svelte`).
- **Privacy** (`/privacy`): what is stored, who sees it and which services are involved. Linked from "Your account" and when signing in. If the code changes any of it, the page has to change too.
- **Visits**: counted in our own Umami, without cookies (`src/lib/stats/visits.ts`). Only the kind of screen is sent, never the address. They need `VITE_UMAMI_URL` and `VITE_UMAMI_WEBSITE_ID` in Vercel; without them nothing is counted. `VITE_UMAMI_SKIP` leaves some accounts out (`.env.example` explains how).
- **Events**: the few that neither Dexie nor the visits can tell (`src/lib/stats/events.ts`). The name and one option, nothing else.
- **Failures**: they go to the same Umami (`src/lib/stats/failures.ts`): the type, the lines of our code, the kind of screen and the commit. The message only if it's the browser's, and cleaned up. A "no" that is explained to people is a `Refusal` and isn't reported. The server's are sent by `api/_failures.js`, with the `server` environment.
- `src/lib/data.ts`, with what's in `src/lib/data/`, is the only place that talks to the database; screens only use `db.cloud` for the session and the invitations.
- The rest of `src/lib/` is one folder per topic: `money`, `expenses`, `recurring`, `people`, `groups`, `account`, `device` (notifications, installing, what's stored on the phone), `ui` (dialogs, animations, icons), `stats` and `common`. The pieces of each screen are in `components/`, by the same topics.

## Test it before relying on it

With two phones, one of them an iPhone, and the app installed on both:

1. Invite the other one and open the same group on both.
2. Turn on airplane mode, and add an expense on each.
3. Close the app, open it offline and check that they're still there.
4. Go back online: both expenses should show up on both phones.
