'use strict';

const express = require('express');
const db = require('../db');
const {
  validateCreate,
  validateUpdate,
  validateStatusUpdate,
  parseListQuery,
  isValidId,
} = require('../utils/validate');

const router = express.Router();

const TASK_COLUMNS = 'id, title, description, status, due_date, created_at, updated_at';

const statements = {
  getById: db.prepare(`SELECT ${TASK_COLUMNS} FROM tasks WHERE id = ?`),
  insert: db.prepare(
    'INSERT INTO tasks (title, description, status, due_date) VALUES (?, ?, ?, ?)'
  ),
  update: db.prepare(
    `UPDATE tasks
     SET title = ?, description = ?, status = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ),
  updateStatus: db.prepare(
    'UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ),
  remove: db.prepare('DELETE FROM tasks WHERE id = ?'),
};

function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  if (details) error.details = details;
  return error;
}

function parseId(rawId) {
  if (!isValidId(rawId)) {
    throw httpError(400, 'รหัสงานไม่ถูกต้อง (ต้องเป็นจำนวนเต็มบวก)');
  }
  return Number(rawId);
}

function findTaskOrThrow(id) {
  const task = statements.getById.get(id);
  if (!task) {
    throw httpError(404, `ไม่พบงานรหัส ${id}`);
  }
  return task;
}

function assertValid(errors) {
  if (errors.length > 0) {
    throw httpError(400, 'ข้อมูลไม่ถูกต้อง', errors);
  }
}

// GET /api/tasks?status=todo&sort=due_date&order=asc
router.get('/', (req, res) => {
  const { status, sort, order } = parseListQuery(req.query);

  const params = [];
  let sql = `SELECT ${TASK_COLUMNS} FROM tasks`;
  if (status) {
    sql += ' WHERE status = ?';
    params.push(status);
  }

  if (sort === 'due_date') {
    // Tasks without a due date always go last, regardless of sort direction.
    sql += ` ORDER BY (due_date IS NULL) ASC, due_date ${order === 'asc' ? 'ASC' : 'DESC'}, id ${order === 'asc' ? 'ASC' : 'DESC'}`;
  } else {
    sql += ` ORDER BY created_at ${order === 'asc' ? 'ASC' : 'DESC'}, id ${order === 'asc' ? 'ASC' : 'DESC'}`;
  }

  const rows = db.prepare(sql).all(...params);
  res.json({ data: rows });
});

// GET /api/tasks/:id
router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const task = findTaskOrThrow(id);
  res.json({ data: task });
});

// POST /api/tasks
router.post('/', (req, res) => {
  const { values, errors } = validateCreate(req.body);
  assertValid(errors);

  const info = statements.insert.run(
    values.title,
    values.description,
    values.status,
    values.due_date
  );
  const task = statements.getById.get(Number(info.lastInsertRowid));
  res.status(201).location(`/api/tasks/${task.id}`).json({ data: task });
});

// PUT /api/tasks/:id
router.put('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = findTaskOrThrow(id);

  const { values, errors } = validateUpdate(req.body, existing);
  assertValid(errors);

  statements.update.run(
    values.title,
    values.description,
    values.status,
    values.due_date,
    id
  );
  res.json({ data: statements.getById.get(id) });
});

// PATCH /api/tasks/:id/status
router.patch('/:id/status', (req, res) => {
  const id = parseId(req.params.id);
  findTaskOrThrow(id);

  const { values, errors } = validateStatusUpdate(req.body);
  assertValid(errors);

  statements.updateStatus.run(values.status, id);
  res.json({ data: statements.getById.get(id) });
});

// DELETE /api/tasks/:id
router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const info = statements.remove.run(id);
  if (info.changes === 0) {
    throw httpError(404, `ไม่พบงานรหัส ${id}`);
  }
  res.status(204).end();
});

module.exports = router;
