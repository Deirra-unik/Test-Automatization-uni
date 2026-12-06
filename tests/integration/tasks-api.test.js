import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { openTaskStore } from '../../src/task-store.js';

let store;
let api;

beforeEach(() => {
  store = openTaskStore(':memory:');
  api = request(createApp(store));
});

afterEach(() => store.close());

describe('API завдань', () => {
  it('створює активне завдання, повертає його та додає до списку', async () => {
    const { body: task } = await api.post('/api/tasks').send({ title: '  Підготувати звіт  ' }).expect(201);

    expect(task).toEqual({ id: expect.any(Number), title: 'Підготувати звіт', completed: false });
    await api.get('/api/tasks/' + task.id).expect(200, task);
    await api.get('/api/tasks').expect(200, [task]);
  });

  it('редагує назву і статус незалежно та дозволяє зняти позначку', async () => {
    const { body: task } = await api.post('/api/tasks').send({ title: 'Чернетка' }).expect(201);
    const path = '/api/tasks/' + task.id;

    await api.patch(path).send({ completed: true }).expect(200, { ...task, completed: true });
    await api.patch(path).send({ title: 'Звіт' }).expect(200, { ...task, title: 'Звіт', completed: true });
    await api.patch(path).send({ completed: false }).expect(200, { ...task, title: 'Звіт', completed: false });
  });

  it('видаляє завдання й повертає 404 при повторному зверненні', async () => {
    const { body: task } = await api.post('/api/tasks').send({ title: 'Видалити чернетку' }).expect(201);
    const path = '/api/tasks/' + task.id;

    await api.delete(path).expect(204);
    await api.get(path).expect(404);
    await api.delete(path).expect(404);
    await api.patch(path).send({ completed: true }).expect(404);
    await api.get('/api/tasks').expect(200, []);
  });

  it('відхиляє порожню назву й залишає базу порожньою', async () => {
    await api.post('/api/tasks').send({ title: '   ' }).expect(400, { error: 'Введіть назву завдання.' });
    await api.get('/api/tasks').expect(200, []);
  });

  it('повертає 400 для некоректного JSON і некоректного ID', async () => {
    await api.post('/api/tasks').set('Content-Type', 'application/json').send('{').expect(400);
    await api.get('/api/tasks/0').expect(400);
  });

  it('зчитує завдання після повторного відкриття SQLite', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'cursach-tests-'));
    const filename = join(directory, 'tasks.sqlite');
    let diskStore = openTaskStore(filename);

    try {
      const { body: task } = await request(createApp(diskStore))
        .post('/api/tasks').send({ title: 'Збережене завдання' }).expect(201);
      diskStore.close();
      diskStore = openTaskStore(filename);
      await request(createApp(diskStore)).get('/api/tasks').expect(200, [task]);
    } finally {
      diskStore.close();
      unlinkSync(filename);
      rmdirSync(directory);
    }
  });
});
