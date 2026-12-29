# Visa document checker

Checks Swiss tourist visa documents for Indian citizens living in India, and says **good**, **needs fixing** or **not sure**, with the reason. It isn't an official visa service, and a good result doesn't mean a visa will be approved. **Use made-up documents only.**

Public sample: https://charming-caterpillar-479.convex.site

<img src="docs/demo.gif" alt="Demo: the trip timeline shows the insurance ending on 12 May, so 13 and 14 May turn red; changing the insurance end date to 14 May clears them." width="320">

## Set up on a new laptop

You need Node.js 24, Google Chrome and access to this repo.

1. Copy the project, then install what it needs:
   ```
   gh repo clone visa-checker
   cd visa-checker
   npm ci
   ```
2. Make the test server on this laptop. It never touches the public site:
   ```
   npm run setup
   ```
3. Start the server and the website, each in its own Terminal window, and leave both open:
   ```
   npm run mac:server
   npm run dev
   ```
4. Open http://localhost:5173

**Google sign-in:** open http://127.0.0.1:6790/settings/environment-variables and replace the two `not-set-yet` values, `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET`. The ID is in the Google console under Clients. The secret is in your password manager; if it's lost, make a new one there. Never put it in a file, a chat or this repo.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run check FILE` | Checks one document on this laptop |
| `npm run test:files` | Makes the made-up test documents |
| `npm test` | Quick automatic tests |
| `npm run test:must` | The 41 document cases (server and website must be running) |
| `npm run build:sample` | Builds the public, sample-only website |

The plan is in `PRD.md` and `TDD.md`, and the screens are in `SCREENS.md`.

**The public server:** ordinary commands use the server on this laptop. To reach the public one, run `npx convex login` once, then add `--deployment charming-caterpillar-479` to that one command. Never set `ALLOW_TEST_ACCOUNTS` there.

**Not in this repo:** secrets, and the made-up documents and answers in `~/visa-checker-test-files`. `npm run test:files` makes the basic set again.
