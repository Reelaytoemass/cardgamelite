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
4. Restart the dev server after changing `.env`.

The casino lounge stays locked until a user is authenticated. Without Supabase configuration, the sign-in form is disabled and the page explains how to connect a project. Never put a Supabase service-role key in this frontend; the anon/publishable key is intended for browser use. Configure appropriate Supabase Auth and database policies before adding any user data.

## Games

- **Property Tycoon:** a small, original property-trading board game with a computer-controlled neighbor.
- **Yahtzee:** a five-dice scorecard game.
- **Blackjack:** available in the casino lounge after sign-in; chips are virtual and local to the current session.
- Other listed games are placeholders for future additions.
