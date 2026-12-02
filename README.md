# Tabletop Club

A responsive game-night hub with playable Property Tycoon and Yahtzee, plus a Firebase-authenticated casino lounge with virtual-chip Blackjack, Roulette, Slots, Baccarat, and Craps. Casino-style games are for entertainment only; chips have no cash value.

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
       "players": {
         "$uid": {
           ".read": "auth != null && auth.uid === $uid",
           ".write": "auth != null && auth.uid === $uid"
         }
       },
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
       },
       "pokerPrivate": {
         "$roomId": {
           "hostState": {
             ".read": "auth != null && auth.uid === root.child('rooms').child($roomId).child('game').child('hostUid').val()",
             ".write": "auth != null && auth.uid === root.child('rooms').child($roomId).child('game').child('hostUid').val()"
           },
           "hands": {
             "$uid": {
               ".read": "auth != null && (auth.uid === $uid || auth.uid === root.child('rooms').child($roomId).child('game').child('hostUid').val())",
               ".write": "auth != null && auth.uid === root.child('rooms').child($roomId).child('game').child('hostUid').val()"
             }
           }
         }
       }
     }
   }
   ```

   Click **Publish**. These rules let each signed-in player read and update their own casino balance, require sign-in for online rooms, allow only the room host to update public game state, and keep poker hole cards readable only by the player and host. Signed-in guests can submit their own join requests and moves.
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
6. To publish on Firebase Hosting, select **Set up Firebase Hosting** when registering the web app, then install the Firebase CLI with `npm install -g firebase-tools`. Run `firebase login` and `firebase use --add` from the project directory to select your Firebase project. Build and deploy with:

   ```sh
   npm run build
   firebase deploy --only hosting
   ```

   The included `firebase.json` publishes Vite's `dist` build. After deployment, add the Hosting domain shown in the CLI output to **Authentication → Settings → Authorized domains**. For later updates, rebuild and deploy again.

## Games

- **Property Tycoon:** a property-trading game using all 40 classic U.S. board spaces, names, prices, base rents, color groups, railroads, utilities, taxes, and jail. This version does not yet include houses, hotels, mortgages, auctions, or player trading.
- **Online Property Tycoon:** create a room and share its invite link; up to four people can play, with bots filling open seats. Rooms are temporary and the creator must stay connected.
- **Yahtzee:** a five-dice scorecard game.
- **Chess:** local two-player chess with legal moves, check, checkmate, and queen promotion.
- **Checkers:** local two-player checkers with mandatory captures, chain jumps, and kings.
- **Pool:** a local two-player 8-ball game with mouse and touch aiming.
- **Casino lounge:** Choose Blackjack, single-zero Roulette, Slots, Punto Banco Baccarat, or Pass Line Craps after email sign-in; you can switch games from the lounge. Winning profits are doubled, and your virtual-chip balance and loan debt are saved to your Firebase account.
- **Bank loans:** claim 1,000 chips from the casino lounge at any time outside an active Blackjack or Craps round. Loans can be repeated; winnings pay down outstanding loan debt before adding profit to the balance.
- **Poker Night:** online Texas Hold’em for up to eight signed-in players. Hosts can invite friends before starting; bots fill empty seats. Each player starts with 1,000 free tournament chips, separate from their casino balance. The host must stay connected while the table is active.

Online rooms use Firebase Realtime Database and anonymous guest accounts. Invite links grant access to that room; do not put sensitive data in game messages. Firebase's no-cost plan has usage limits, and providers can change free-tier terms.
