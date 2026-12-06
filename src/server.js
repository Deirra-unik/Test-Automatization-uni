import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openTaskStore } from './task-store.js';

const filename = process.env.TASK_DB_PATH || fileURLToPath(new URL('../data/tasks.sqlite', import.meta.url));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const store = openTaskStore(filename);
const server = createServer(createApp(store));

server.on('error', (error) => {
  console.error('Не вдалося запустити сервер:', error.message);
  store.close();
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log(`Трекер завдань: http://${host}:${server.address().port}`);
});

function shutdown() {
  server.close(() => store.close());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
