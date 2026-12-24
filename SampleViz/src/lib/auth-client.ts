import { createAuthClient } from "better-auth/react";
import { toast } from "../hooks/use-toast";

export const authClient = createAuthClient();

// Sends the visitor to Google and back to the page they were on. An unsaved graph or a half-filled Create
// form survives the trip, because both are kept in this tab's session storage.
export async function logIn() {
  const { pathname, search } = window.location;
  const { error } = await authClient.signIn
    .social({ provider: "google", callbackURL: pathname + search, errorCallbackURL: pathname })
    .catch(() => ({ error: true }));
  if (error) {
    toast.destructive({ title: "Couldn't start the login", description: "Check your connection and try again." });
  }
}
