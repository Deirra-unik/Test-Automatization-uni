import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function toTask(row) {
  if (row) {
    return { id: row.id, title: row.title, completed: row.completed === 1 };
  }
}

export function openTaskStore(filename) {
  if (filename !== ':memory:') {
    mkdirSync(dirname(filename), { recursive: true });
  }

  const database = new DatabaseSync(filename);
  database.exec(`
    PRAGMA busy_timeout = 3000;

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
    );
  `);

  const insert = database.prepare('INSERT INTO tasks (title) VALUES (?) RETURNING id, title, completed');
  const list = database.prepare('SELECT id, title, completed FROM tasks ORDER BY id DESC');
  const find = database.prepare('SELECT id, title, completed FROM tasks WHERE id = ?');
  const update = database.prepare(`
    UPDATE tasks
    SET title = COALESCE(?, title), completed = COALESCE(?, completed)
    WHERE id = ?
    RETURNING id, title, completed
  `);
  const remove = database.prepare('DELETE FROM tasks WHERE id = ?');

  return {
    create: (title) => toTask(insert.get(title)),
    list: () => list.all().map(toTask),
    find: (id) => toTask(find.get(id)),
    update(id, { title, completed }) {
      const storedStatus = completed === undefined ? null : Number(completed);
      return toTask(update.get(title ?? null, storedStatus, id));
    },
    remove: (id) => remove.run(id).changes === 1,
    close: () => database.close(),
  };
}
