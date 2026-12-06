import { describe, expect, it } from 'vitest';
import { MAX_TITLE_LENGTH, normalizeTitle, parseTaskUpdate, TaskInputError } from '../../src/task.js';

describe('Назва завдання', () => {
  it('прибирає пробіли на початку та в кінці', () => {
    expect(normalizeTitle('  Підготувати звіт  ')).toBe('Підготувати звіт');
  });

  it.each(['', '  ', undefined, 123])('відхиляє некоректну назву %j', (title) => {
    expect(() => normalizeTitle(title)).toThrow(TaskInputError);
  });

  it('приймає назву максимальної довжини', () => {
    const title = 'а'.repeat(MAX_TITLE_LENGTH);
    expect(normalizeTitle(title)).toBe(title);
  });

  it('відхиляє занадто довгу назву', () => {
    expect(() => normalizeTitle('а'.repeat(MAX_TITLE_LENGTH + 1))).toThrow(TaskInputError);
  });
});

describe('Редагування завдання', () => {
  it('нормалізує назву та зберігає логічне значення false', () => {
    expect(parseTaskUpdate({ title: '  Звіт  ', completed: false }))
      .toEqual({ title: 'Звіт', completed: false });
  });

  it('приймає тільки зміну статусу', () => {
    expect(parseTaskUpdate({ completed: true })).toEqual({ completed: true });
  });

  it.each([null, {}, [], { completed: 'true' }])('відхиляє некоректне оновлення %j', (update) => {
    expect(() => parseTaskUpdate(update)).toThrow(TaskInputError);
  });
});
