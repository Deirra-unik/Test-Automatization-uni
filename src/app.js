import { fileURLToPath } from 'node:url';
import express from 'express';
import { normalizeTitle, parseTaskUpdate, TaskInputError } from './task.js';

const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

function taskId(value) {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id <= 0) {
    throw new TaskInputError('Некоректний номер завдання.');
  }
  return id;
}

function sendTask(response, task) {
  if (!task) {
    return response.status(404).json({ error: 'Завдання не знайдено.' });
  }
  return response.json(task);
}

export function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/tasks', (_request, response) => {
    response.json(store.list());
  });

  app.post('/api/tasks', (request, response) => {
    const task = store.create(normalizeTitle(request.body?.title));
    response.location(`/api/tasks/${task.id}`).status(201).json(task);
  });

  app.get('/api/tasks/:id', (request, response) => {
    sendTask(response, store.find(taskId(request.params.id)));
  });

  app.patch('/api/tasks/:id', (request, response) => {
    const changes = parseTaskUpdate(request.body);
    sendTask(response, store.update(taskId(request.params.id), changes));
  });

  app.delete('/api/tasks/:id', (request, response) => {
    if (!store.remove(taskId(request.params.id))) {
      return sendTask(response);
    }
    return response.status(204).end();
  });

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Запитуваний ресурс не знайдено.' });
  });
  app.use(express.static(publicDirectory));

  app.use((error, _request, response, next) => {
    if (response.headersSent) {
      return next(error);
    }
    if (error instanceof TaskInputError) {
      return response.status(400).json({ error: error.message });
    }
    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ error: 'Некоректний JSON.' });
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: 'Запит завеликий.' });
    }
    console.error(error);
    return response.status(500).json({ error: 'Не вдалося виконати запит.' });
  });

  return app;
}
