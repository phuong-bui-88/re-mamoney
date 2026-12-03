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
   for the Vercel deployment, or your ngrok domain when testing from a phone (`ngrok http 8081`).
   `http://<LAN-IP>` can never work (insecure context); always use https.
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
