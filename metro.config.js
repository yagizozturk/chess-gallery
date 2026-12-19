// Expo's Metro config with Sentry's serializer: every bundle gets a debug id, so the source maps
// uploaded at build time match the crashes reported from it (specs/029).
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

// Rive files (assets/rive) are bundled like images.
config.resolver.assetExts.push("riv");

module.exports = config;
