// Expo's Metro config with Sentry's serializer: every bundle gets a debug id, so the source maps
// uploaded at build time match the crashes reported from it (specs/029).
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
