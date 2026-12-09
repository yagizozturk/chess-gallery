import { Redirect } from "expo-router";

// Deep link target of OAuth redirects (artofchess://auth/callback). openAuthSessionAsync already read
// the URL, so just go back into the app.
export default function AuthCallback() {
  return <Redirect href="/" />;
}
