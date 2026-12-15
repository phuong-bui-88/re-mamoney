# MaMoney

React Native + TypeScript money-tracking app (Expo) with Firebase backend, Zustand state, and Jest tests.

[![codecov](https://codecov.io/gh/phuong-bui-88/re-mamoney/graph/badge.svg)](https://codecov.io/gh/phuong-bui-88/re-mamoney)

See [AGENTS.md](AGENTS.md) for project conventions and commands.

## Google sign-in setup

1. **Firebase Console** → Authentication → Sign-in method → **Google → Enable** (pick a support
   email, save). This also creates a *Web* OAuth client; copy its client ID from the Google
   provider panel ("Web SDK configuration") into `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
2. Authentication → Settings → **Authorized domains**: `localhost` and `*.firebaseapp.com` are
   pre-authorized. Add every other domain you serve the app from — e.g. `re-mamoney.vercel.app`
   for the Vercel deployment, or your ngrok domain when testing from a phone.
   `http://<LAN-IP>` can never work (insecure context); always use https.

   **Phone testing with `npm run share:web`:** use ONE fixed ngrok domain, so you add it once
   instead of for every new random URL (Google has no API to edit the Web client's origins):
   1. https://dashboard.ngrok.com/domains → claim your free domain.
   2. `.env.local`: `NGROK_DOMAIN=<your-domain>` — the full domain from the dashboard, e.g. `xyz.ngrok-free.dev` (not `EXPO_PUBLIC_`, never bundled).
   3. Google Cloud Console → Credentials → **Web client** → Authorized JavaScript origins:
      `https://<your-domain>` (phone login uses GIS One Tap, which checks this).
   4. Firebase → Authentication → Settings → Authorized domains: `<your-domain>`.

   `share:web` then always serves that domain. If a random-URL tunnel is running, it restarts
   it on the fixed domain. Every run it checks both settings: that the domain is a Firebase authorized domain,
   and (with Google's public origin check) that the Web client allows `https://<domain>`, and
   warns with the page to fix if either is missing. Without `NGROK_DOMAIN` it falls back to a random URL and
   prints these steps. Helper tests: `./scripts/test-share-web.sh`.
3. **Web is done** at this point: desktop uses a popup, phone browsers use a redirect.
4. **iOS / Android** (Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID,
   same project as Firebase):
   - iOS: bundle ID `com.mamoney.app` → `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`
   - Android: package `com.mamoney.app` + SHA-1 from `eas credentials -p android` →
     `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`
5. Native Google sign-in needs a **development build**, not Expo Go:
   ```bash
   eas build --profile development -p android   # or -p ios
   npx expo start --dev-client
   ```
   For EAS builds, also add the `EXPO_PUBLIC_GOOGLE_*` values as EAS environment variables (the
   build server does not read `.env.local`). `app.config.js` registers the iOS reversed client ID
   URL scheme automatically when `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` is set.
