# Tabletop Club

A responsive game-night hub with playable Property Tycoon and Yahtzee, plus a Supabase-authenticated casino lounge with virtual-chip Blackjack. Casino-style games are for entertainment only; chips have no cash value.

## Run locally

```sh
npm install
npm run dev
```

Build the production site with `npm run build`.

## Connect Supabase

1. Copy `.env.example` to `.env` in the project root.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project URL and publishable/anon key from your Supabase project.
3. In Supabase, enable Email authentication. For sign-up confirmation, configure the email provider and redirect URLs for your local and deployed app.
4. In Supabase Auth, enable **Anonymous Sign-Ins**. Board-game guests use anonymous sessions; this does not unlock the casino, which still requires an email account.
5. Enable Realtime for the project and run this SQL once in the Supabase SQL editor to authorize authenticated (including anonymous) users on game-room channels:

   ```sql
   create policy "Allow authenticated tycoon room messages"
   on realtime.messages
   for all
   to authenticated
   using (realtime.topic() like 'tycoon:%')
   with check (realtime.topic() like 'tycoon:%');
   ```

6. Restart the dev server after changing `.env`.

The casino lounge stays locked until a non-anonymous email account is authenticated. Anonymous board-game sessions do not unlock it. Without Supabase configuration, the sign-in form is disabled and the page explains how to connect a project. Never put a Supabase service-role key in this frontend; the anon/publishable key is intended for browser use. Configure appropriate Supabase Auth and database policies before adding any user data.

## Games

- **Property Tycoon:** a small, original property-trading board game with a computer-controlled neighbor.
- **Online Property Tycoon:** create a room and share its invite link; up to four people can play, with bots filling open seats. Rooms are temporary and the creator must stay connected.
- **Yahtzee:** a five-dice scorecard game.
- **Blackjack:** available in the casino lounge after sign-in; chips are virtual and local to the current session.
- Other listed games are placeholders for future additions.

Online rooms use private Supabase Realtime channels and anonymous guest sessions. Invite links grant access to that room; do not put sensitive data in game messages.
