import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { getClient, getDb } from "./mongodb.js";

// Google only accepts logins that return to an address registered with it, so this is one fixed address
// per environment: the live site on Vercel, the dev server otherwise. BETTER_AUTH_URL overrides both.
function baseURL() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return live ? `https://${live}` : "http://localhost:5173";
}

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function createAuth() {
  return betterAuth({
    baseURL: baseURL(),
    secret: required("BETTER_AUTH_SECRET"),
    database: mongodbAdapter(getDb(), { client: getClient() }),
    socialProviders: {
      google: {
        clientId: required("GOOGLE_CLIENT_ID"),
        clientSecret: required("GOOGLE_CLIENT_SECRET"),
        prompt: "select_account",
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

// Created on first use, so a missing setting is reported by the request that needs it.
export function getAuth() {
  return (auth ??= createAuth());
}

export async function getUserId(request: Request): Promise<string | null> {
  const session = await getAuth().api.getSession({ headers: request.headers });
  return session?.user.id ?? null;
}
