import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createProvider } from './provider.js';
import { openStore } from './store.js';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const store = openStore(fileURLToPath(new URL('../data/campaigns.sqlite', import.meta.url)));
const provider = createProvider({
  apiKey: process.env.OPENAI_API_KEY?.trim(),
  model: process.env.OPENAI_MODEL?.trim() || undefined,
});
const server = createApp({ store, provider }).listen(port, host, () => {
  console.log(`Campaign Studio is ready at http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => store.close()));
}
