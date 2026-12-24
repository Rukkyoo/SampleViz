# SampleViz

Visualize how songs sample, interpolate and parody each other. Add an original song and the tracks built on it, keep going with the songs built on those, explore the family tree or its timeline, share it with a public link, and ask an AI music historian about the connections.

Built with React, Vite, Tailwind CSS and React Flow, with API routes that run as Vercel Functions, MongoDB for storage and Gemini for the historian.

## Run it locally

You need Node.js 22 or later, a MongoDB database, a Spotify app, a Google AI API key and a Google OAuth client.

1. Install the dependencies: `npm install`
2. Create a `.env` file in this folder with the settings below.
3. Start the app: `npm run dev`

| Setting | What it is for |
|---|---|
| `MONGODB_URI` | Database connection string. Without it, saving and My Viz return an error. |
| `MONGODB_DB` | Optional database name. Defaults to `sampleviz`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login. The OAuth client must allow the redirect address `<site>/api/auth/callback/google` for the live site and for `http://localhost:5173`. |
| `BETTER_AUTH_SECRET` | Protects login sessions. Use a long random value. Changing it logs everyone out. |
| `BETTER_AUTH_URL` | Optional site address for logins. Defaults to the production address on Vercel and `http://localhost:5173` elsewhere. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | The AI music historian. |
| `CLIENT_ID`, `CLIENT_SECRET` | Spotify app credentials, used to look up tracks. These are built into the browser code, so visitors can read them. |

On Vercel, add the same settings as environment variables. The Spotify values are read when the site is built, so redeploy after changing them.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and its API routes |
| `npm run build` | Checks types and builds for production |
| `npm run lint` | Checks the code style |
| `npm test` | Runs the tests |
| `npm run preview` | Serves the production build, without the API routes |

## Where things are

- `src/pages`: Home, Create, My Viz, shared graphs and the 404 page
- `src/components/lightswind`: third-party UI components, not linted
- `api`: the login, chat, visualization and sharing routes, used both on Vercel and by `npm run dev`
- `tests`: automated tests

## Good to know

- Anyone can create and explore a graph. Saving it needs a Google login; until then it only lasts as long as the browser tab.
- Any song in a graph can have songs built on it, up to 50 connected songs per graph. The timeline uses each song's year, which can be edited because Spotify sometimes gives the year of a reissue.
- A saved graph can get a public link (`/g/...`) with a preview image. Turning the link off stops the page right away; the image can stay in Vercel's cache for up to 5 minutes, and apps where the link was posted may keep their own copy.
- Graphs saved before accounts existed move into an account the first time someone logs in from the same browser.
- Login works on the live site and at `http://localhost:5173`, not on Vercel preview deployments, because Google only accepts registered addresses.
- The historian allows 20 questions per visitor every 10 minutes. The count is kept in each server's memory, so for a firm limit add a rate-limit rule for `/api/chat` in the Vercel Firewall.
