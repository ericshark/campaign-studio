import { createApp } from '../server/app.js';
import { openStore } from '../server/store.js';
import { testProvider } from './fixtures.js';

const store = openStore(':memory:');
const server = createApp({ store, provider: testProvider }).listen(4181, '127.0.0.1');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => store.close()));
}
