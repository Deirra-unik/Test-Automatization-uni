export const MAX_TITLE_LENGTH = 100;

export class TaskInputError extends Error {}

export function normalizeTitle(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TaskInputError('Введіть назву завдання.');
  }

  const title = value.trim();
  if (title.length > MAX_TITLE_LENGTH) {
    throw new TaskInputError(`Назва має містити до ${MAX_TITLE_LENGTH} символів.`);
  }

  return title;
}

export function parseTaskUpdate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TaskInputError('Передайте назву або статус завдання.');
  }

  const update = {};

  if (Object.hasOwn(input, 'title')) {
    update.title = normalizeTitle(input.title);
  }

  if (Object.hasOwn(input, 'completed')) {
    if (typeof input.completed !== 'boolean') {
      throw new TaskInputError('Статус завдання має бути логічним значенням.');
    }
    update.completed = input.completed;
  }

  if (update.title === undefined && update.completed === undefined) {
    throw new TaskInputError('Передайте назву або статус завдання.');
  }

  return update;
}
