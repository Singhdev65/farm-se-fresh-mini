import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";
import { GOOGLE_CLIENT_ID, GOOGLE_ENABLED } from "../../config";

// The provider injects Google's sign-in script, so it lives here (login and register only)
// rather than around the whole app, where every page paid for it.
export default function GoogleButton(props) {
  if (!GOOGLE_ENABLED) return null;
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <GoogleLogin theme="outline" size="large" shape="pill" {...props} />
    </GoogleOAuthProvider>
  );
}
