'use strict';

const STATUSES = ['todo', 'in_progress', 'done'];
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validate a due date value.
 * Returns { ok: true, value: 'YYYY-MM-DD' | null } or { ok: false }.
 */
function parseDueDate(value) {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string') return { ok: false };

  const trimmed = value.trim();
  const match = DATE_PATTERN.exec(trimmed);
  if (!match) return { ok: false };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return { ok: false };

  return { ok: true, value: trimmed };
}

function validateTitle(value, errors) {
  if (typeof value !== 'string') {
    errors.push({ field: 'title', message: 'ชื่องานต้องเป็นข้อความ' });
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push({ field: 'title', message: 'กรุณากรอกชื่องาน' });
    return undefined;
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    errors.push({
      field: 'title',
      message: `ชื่องานต้องไม่เกิน ${MAX_TITLE_LENGTH} ตัวอักษร`,
    });
    return undefined;
  }
  return trimmed;
}

function validateDescription(value, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    errors.push({ field: 'description', message: 'รายละเอียดต้องเป็นข้อความ' });
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    errors.push({
      field: 'description',
      message: `รายละเอียดต้องไม่เกิน ${MAX_DESCRIPTION_LENGTH} ตัวอักษร`,
    });
    return undefined;
  }
  return trimmed.length === 0 ? null : trimmed;
}

function validateStatus(value, errors) {
  if (typeof value !== 'string' || !STATUSES.includes(value)) {
    errors.push({
      field: 'status',
      message: `สถานะต้องเป็นหนึ่งใน: ${STATUSES.join(', ')}`,
    });
    return undefined;
  }
  return value;
}

/**
 * Validate the payload for POST /api/tasks.
 * Unknown fields are ignored. Returns { values, errors }.
 */
function validateCreate(body) {
  const errors = [];
  if (!isPlainObject(body)) {
    return {
      values: null,
      errors: [{ field: 'body', message: 'ข้อมูลที่ส่งมาต้องเป็น JSON object' }],
    };
  }

  const values = {};

  values.title = validateTitle(body.title, errors);
  values.description = validateDescription(body.description, errors);
  values.status =
    body.status === undefined ? 'todo' : validateStatus(body.status, errors);

  const dueDate = parseDueDate(body.due_date);
  if (!dueDate.ok) {
    errors.push({
      field: 'due_date',
      message: 'วันครบกำหนดต้องอยู่ในรูปแบบ YYYY-MM-DD และเป็นวันที่จริง',
    });
  } else {
    values.due_date = dueDate.value;
  }

  return { values, errors };
}

/**
 * Validate the payload for PUT /api/tasks/:id.
 * `existing` is the current task row. Title is required; other fields that are
 * omitted keep their current values. Returns { values, errors }.
 */
function validateUpdate(body, existing) {
  const errors = [];
  if (!isPlainObject(body)) {
    return {
      values: null,
      errors: [{ field: 'body', message: 'ข้อมูลที่ส่งมาต้องเป็น JSON object' }],
    };
  }

  const values = {};

  values.title = validateTitle(body.title, errors);

  if (body.status === undefined) {
    values.status = existing.status;
  } else {
    values.status = validateStatus(body.status, errors);
  }

  if (body.description === undefined) {
    values.description = existing.description;
  } else {
    values.description = validateDescription(body.description, errors);
  }

  if (body.due_date === undefined) {
    values.due_date = existing.due_date;
  } else {
    const dueDate = parseDueDate(body.due_date);
    if (!dueDate.ok) {
      errors.push({
        field: 'due_date',
        message: 'วันครบกำหนดต้องอยู่ในรูปแบบ YYYY-MM-DD และเป็นวันที่จริง',
      });
    } else {
      values.due_date = dueDate.value;
    }
  }

  return { values, errors };
}

/**
 * Validate the payload for PATCH /api/tasks/:id/status.
 */
function validateStatusUpdate(body) {
  const errors = [];
  if (!isPlainObject(body)) {
    return {
      values: null,
      errors: [{ field: 'body', message: 'ข้อมูลที่ส่งมาต้องเป็น JSON object' }],
    };
  }
  const status = validateStatus(body.status, errors);
  return { values: { status }, errors };
}

const SORT_COLUMNS = {
  created_at: 'created_at',
  due_date: 'due_date',
};

/**
 * Validate list query params. Falls back to safe defaults on invalid values
 * instead of failing, and reports unknown values via `warnings` (unused for now).
 */
function parseListQuery(query) {
  const status =
    typeof query.status === 'string' && STATUSES.includes(query.status)
      ? query.status
      : null;

  const sort = SORT_COLUMNS[query.sort] ? query.sort : 'created_at';
  const order = String(query.order).toLowerCase() === 'asc' ? 'asc' : 'desc';

  return { status, sort, order };
}

module.exports = {
  STATUSES,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  validateCreate,
  validateUpdate,
  validateStatusUpdate,
  parseListQuery,
  isValidId,
};

function isValidId(rawId) {
  return typeof rawId === 'string' && /^[1-9]\d*$/.test(rawId) && Number.isSafeInteger(Number(rawId));
}
