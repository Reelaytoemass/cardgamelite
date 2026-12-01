# Tabletop Club

A responsive game-night hub with playable Property Tycoon and Yahtzee, plus a Firebase-authenticated casino lounge with virtual-chip Blackjack. Casino-style games are for entertainment only; chips have no cash value.

## Run locally

```sh
npm install
npm run dev
```

Build the production site with `npm run build`.

## Set up Firebase

1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/). Add a **Web app** to the project and copy its web configuration.
2. In **Build → Authentication → Sign-in method**, enable **Email/Password** and **Anonymous**. Email/Password is for casino accounts; anonymous accounts let board-game guests join without an email.
3. In **Build → Realtime Database**, create a database and select a location. Open the **Rules** tab and replace the rules with:

   ```json
   {
     "rules": {
       "rooms": {
         "$roomId": {
           ".read": "auth != null",
           "game": {
             ".write": "auth != null && ((!data.exists() && newData.child('hostUid').val() === auth.uid) || data.child('hostUid').val() === auth.uid)"
           },
           "joinRequests": {
             "$uid": {
               ".write": "auth != null && auth.uid === $uid",
               ".validate": "newData.hasChildren(['uid', 'playerId', 'name']) && newData.child('uid').val() === auth.uid"
             }
           },
           "joinResults": {
             "$uid": {
               ".write": "auth != null && root.child('rooms').child($roomId).child('game').child('hostUid').val() === auth.uid"
             }
           },
           "actions": {
             "$actionId": {
               ".write": "auth != null && ((!data.exists() && newData.child('uid').val() === auth.uid) || (!newData.exists() && root.child('rooms').child($roomId).child('game').child('hostUid').val() === auth.uid))",
               ".validate": "newData.hasChildren(['uid', 'playerId', 'action']) && newData.child('uid').val() === auth.uid"
             }
           }
         }
       }
     }
   }
   ```

   Click **Publish**. These rules require sign-in, allow only the room host to update the game state, and let signed-in guests submit their own join requests and moves.
4. Copy `.env.example` to `.env`. Fill in these values from your Firebase web app config and Realtime Database:

   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=...
   ```

   Use the exact `databaseURL` shown in the console; the hostname can vary by region.
5. Restart the dev server with `npm run dev`. Firebase web config is intended for client apps; **do not use Admin SDK credentials or service-account private keys in `.env`**.
6. To deploy, add the same `VITE_FIREBASE_*` values to your hosting provider and add your deployed domain to **Authentication → Settings → Authorized domains**.

## Games

- **Property Tycoon:** a small, original property-trading board game with a computer-controlled neighbor.
- **Online Property Tycoon:** create a room and share its invite link; up to four people can play, with bots filling open seats. Rooms are temporary and the creator must stay connected.
- **Yahtzee:** a five-dice scorecard game.
- **Blackjack:** available in the casino lounge after email sign-in; chips are virtual and local to the current session.
- Other listed games are placeholders for future additions.

Online rooms use Firebase Realtime Database and anonymous guest accounts. Invite links grant access to that room; do not put sensitive data in game messages. Firebase's no-cost plan has usage limits, and providers can change free-tier terms.
