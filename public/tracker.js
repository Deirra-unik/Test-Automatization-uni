const form = document.querySelector('#task-form');
const input = document.querySelector('#task-title');
const editorLabel = document.querySelector('#editor-label');
const submitButton = document.querySelector('#submit-task');
const cancelButton = document.querySelector('#cancel-edit');
const filters = [...document.querySelectorAll('[data-filter]')];
const list = document.querySelector('#tasks');
const rowTemplate = document.querySelector('#task-row');
const empty = document.querySelector('#empty');
const errorMessage = document.querySelector('#error');
const progress = document.querySelector('#progress');

const emptyMessages = {
  all: 'Поки що завдань немає.',
  active: 'Активних завдань немає.',
  completed: 'Виконаних завдань немає.',
};

let tasks = [];
let filter = 'all';
let editingId = null;
let busy = false;
let loaded = false;

async function request(path, method = 'GET', data) {
  const options = { method };
  if (data) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }

  const response = await fetch('/api/tasks' + path, options);
  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error);
  }

  if (response.status !== 204) {
    return response.json();
  }
}

function setEditor(task) {
  editingId = task?.id ?? null;
  input.value = task?.title ?? '';
  editorLabel.textContent = task ? 'Редагування завдання' : 'Нове завдання';
  submitButton.textContent = task ? 'Зберегти' : 'Додати';
  cancelButton.hidden = !task;
}

function setControls() {
  for (const control of [input, submitButton, cancelButton, ...filters, ...list.querySelectorAll('input, button')]) {
    control.disabled = busy || !loaded;
  }
}

function replaceTask(updated) {
  tasks = tasks.map((task) => task.id === updated.id ? updated : task);
}

function createRow(task) {
  const row = rowTemplate.content.cloneNode(true);
  const checkbox = row.querySelector('.task-completed');
  const edit = row.querySelector('.edit');
  const remove = row.querySelector('.delete');
  row.querySelector('.task-title').textContent = task.title;
  checkbox.checked = task.completed;

  checkbox.addEventListener('change', async () => {
    await run(async () => {
      replaceTask(await request('/' + task.id, 'PATCH', { completed: checkbox.checked }));
    });
    const current = [...list.querySelectorAll('.task-completed')]
      .find((item) => item.dataset.taskId === String(task.id));
    (current ?? filters.find((button) => button.dataset.filter === filter)).focus();
  });
  checkbox.dataset.taskId = String(task.id);
  edit.addEventListener('click', () => {
    setEditor(task);
    input.focus();
  });
  remove.addEventListener('click', async () => {
    await run(async () => {
      await request('/' + task.id, 'DELETE');
      tasks = tasks.filter((item) => item.id !== task.id);
      if (editingId === task.id) {
        setEditor();
      }
    });
    input.focus();
  });

  return row;
}

function render() {
  const visible = filter === 'all' ? tasks : tasks.filter((task) => task.completed === (filter === 'completed'));
  const completed = tasks.filter((task) => task.completed).length;
  progress.textContent = loaded ? `Виконано ${completed} з ${tasks.length}` : '';
  list.replaceChildren(...visible.map(createRow));
  empty.hidden = !loaded || visible.length !== 0;
  empty.textContent = emptyMessages[filter];

  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }

  setControls();
}

async function run(action) {
  busy = true;
  setControls();
  errorMessage.hidden = true;
  try {
    await action();
  } catch (error) {
    errorMessage.textContent = error instanceof TypeError
      ? 'Зв’язок із сервером перервано. Спробуйте ще раз або оновіть сторінку.'
      : error.message;
    errorMessage.hidden = false;
  } finally {
    busy = false;
    render();
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !loaded) return;

  await run(async () => {
    const data = { title: input.value };
    if (editingId === null) {
      tasks.unshift(await request('', 'POST', data));
      if (filter === 'completed') filter = 'all';
    } else {
      replaceTask(await request('/' + editingId, 'PATCH', data));
    }
    setEditor();
  });
  input.focus();
});

cancelButton.addEventListener('click', () => {
  setEditor();
  errorMessage.hidden = true;
  input.focus();
});

for (const button of filters) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    render();
  });
}

await run(async () => {
  tasks = await request('');
  loaded = true;
});
