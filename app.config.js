// Extends app.json. Registers the iOS reversed Google client ID as a URL scheme so the
// Google sign-in redirect (expo-auth-session) can return to the app in a dev/standalone build.
// The Android redirect uses the package name scheme, which Expo registers automatically.
module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) return config;

  const reversedClientId = iosClientId.split('.').reverse().join('.');
  const existing = config.ios?.infoPlist?.CFBundleURLTypes ?? [];

  return {
    ...config,
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        CFBundleURLTypes: [...existing, { CFBundleURLSchemes: [reversedClientId] }],
      },
    },
  };
};
