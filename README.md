# Campaign Studio

Campaign Studio is a local workspace for turning one product idea into a reviewed campaign. Save an intake, compare three creative directions, approve a Brand Lock, and produce the brief, scripts, ad and social copy, landing-page copy, and prompts. Export the finished handoff as Markdown.

## Start the app

Install Node.js 24 and run these commands in this folder.

```sh
npm ci
npm start
```

Open [Campaign Studio](http://127.0.0.1:4173). The built-in felt cable roll example opens and exports with no API key. It links to the original landing-page walkthrough.

## Connect OpenAI

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` in that file. Restart with `npm start`. To choose another model that supports Structured Outputs, set `OPENAI_MODEL`. The default is `gpt-6.2-sol`.

When you click a generation or review action, the server sends the relevant project text to OpenAI. Those requests may incur usage charges. The app uses your local key on the server and requests `store: false` for Responses API calls. Reference notes are sent as text. Keep sensitive material out of the inputs you choose to send. [OpenAI API quickstart](https://developers.openai.com/api/docs/quickstart)

## Back up projects

Projects are stored in `data/campaigns.sqlite`. Stop the app before copying the file for backup or restoring an earlier copy. Store the backup privately if it contains client material. Use Ctrl+C in the terminal that started the app to stop it. Markdown exports are standalone handoff documents for collaborators.

## Verify the app

```sh
npm test
npx playwright install chromium
PW_HEADLESS=true npm run test:browser
```

The workflow and browser checks use deterministic generation fixtures. They exercise approvals, revisions, review, and export without incurring API usage. To verify live generation after configuration, create a small project and request its brief.
