'use strict';

(() => {
  // ---------------------------------------------------------------------------
  // Constants & helpers
  // ---------------------------------------------------------------------------

  const STATUS_META = {
    todo: { label: 'To Do', badgeClass: 'badge-todo' },
    in_progress: { label: 'กำลังทำ', badgeClass: 'badge-in_progress' },
    done: { label: 'เสร็จแล้ว', badgeClass: 'badge-done' },
  };

  const FORM_COPY = {
    createTitle: 'เพิ่มงานใหม่',
    createSubmit: 'เพิ่มงาน',
    editTitle: 'แก้ไขงาน',
    editSubmit: 'บันทึกการแก้ไข',
    busy: 'กำลังบันทึก...',
  };

  const DEFAULT_FILTERS = { filter: '', sort: 'created_at', order: 'desc' };

  const dateFormatter = new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const dateTimeFormatter = new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  function formatDate(value) {
    const [year, month, day] = String(value).split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? String(value) : dateFormatter.format(date);
  }

  function formatDateTime(value) {
    if (!value) return '';
    const date = new Date(`${String(value).replace(' ', 'T')}Z`);
    return Number.isNaN(date.getTime()) ? String(value) : dateTimeFormatter.format(date);
  }

  function todayIsoLocal() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function isOverdue(task) {
    return Boolean(task.due_date) && task.status !== 'done' && task.due_date < todayIsoLocal();
  }

  function truncate(text, maxLength) {
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
  }

  function friendlyMessage(error) {
    if (error && typeof error.message === 'string' && error.message.trim() !== '') {
      return error.message;
    }
    return 'เกิดข้อผิดพลาดบางอย่าง กรุณาลองใหม่อีกครั้ง';
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  // ---------------------------------------------------------------------------
  // DOM references
  // ---------------------------------------------------------------------------

  const formPanel = document.getElementById('form-panel');
  const formHeading = document.getElementById('form-heading');
  const form = document.getElementById('task-form');
  const titleInput = document.getElementById('title');
  const descriptionInput = document.getElementById('description');
  const statusInput = document.getElementById('status');
  const dueDateInput = document.getElementById('due_date');
  const formErrorEl = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');

  const taskCount = document.getElementById('task-count');
  const listStatus = document.getElementById('list-status');
  const taskList = document.getElementById('task-list');
  const taskTemplate = document.getElementById('task-template');
  const filterButtons = Array.from(document.querySelectorAll('[data-filter]'));
  const sortSelect = document.getElementById('sort');
  const clearFiltersBtn = document.getElementById('clear-filters');
  const toastEl = document.getElementById('toast');

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const state = {
    tasks: [],
    filter: DEFAULT_FILTERS.filter,
    sort: DEFAULT_FILTERS.sort,
    order: DEFAULT_FILTERS.order,
    editingId: null,
    listState: 'idle', // idle | loading | ready | error
    listError: '',
    submitting: false,
  };

  let requestSeq = 0;
  let toastTimer = null;

  // ---------------------------------------------------------------------------
  // API
  // ---------------------------------------------------------------------------

  async function apiRequest(path, { method = 'GET', body } = {}) {
    const options = { method, headers: { Accept: 'application/json' } };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(path, options);
    } catch (networkError) {
      const error = new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
      error.cause = networkError;
      throw error;
    }

    if (response.status === 204) return null;

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const apiError = payload && payload.error ? payload.error : {};
      const error = new Error(apiError.message || `คำขอไม่สำเร็จ (HTTP ${response.status})`);
      error.status = response.status;
      error.details = Array.isArray(apiError.details) ? apiError.details : [];
      throw error;
    }

    return payload && Object.prototype.hasOwnProperty.call(payload, 'data')
      ? payload.data
      : null;
  }

  async function loadTasks({ showLoading = true } = {}) {
    const seq = ++requestSeq;

    if (showLoading) {
      state.listState = 'loading';
      renderList();
    }

    const params = new URLSearchParams();
    if (state.filter) params.set('status', state.filter);
    params.set('sort', state.sort);
    params.set('order', state.order);

    try {
      const tasks = await apiRequest(`/api/tasks?${params.toString()}`);
      if (seq !== requestSeq) return;
      state.tasks = Array.isArray(tasks) ? tasks : [];
      state.listState = 'ready';
      renderList();
    } catch (error) {
      if (seq !== requestSeq) return;
      state.listState = 'error';
      state.listError = friendlyMessage(error);
      renderList();
    }
  }

  // ---------------------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------------------

  function showToast(message, type = 'success') {
    toastEl.textContent = message;
    toastEl.className = `toast toast-${type} is-visible`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 3200);
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  function renderList() {
    taskCount.textContent = state.listState === 'ready' ? `(${state.tasks.length})` : '';
    listStatus.replaceChildren();
    listStatus.className = 'state';
    taskList.hidden = true;

    if (state.listState === 'idle' || state.listState === 'loading') {
      const spinner = createElement('div', 'spinner');
      spinner.setAttribute('aria-hidden', 'true');
      listStatus.append(spinner, createElement('p', '', 'กำลังโหลดรายการงาน...'));
      return;
    }

    if (state.listState === 'error') {
      listStatus.classList.add('state-error');
      const icon = createElement('div', 'state-icon', '⚠️');
      icon.setAttribute('aria-hidden', 'true');
      const title = createElement('p', 'state-title', 'โหลดรายการงานไม่สำเร็จ');
      const message = createElement('p', '', state.listError);
      const retryBtn = createElement('button', 'btn btn-secondary btn-sm', 'ลองใหม่อีกครั้ง');
      retryBtn.type = 'button';
      retryBtn.addEventListener('click', () => loadTasks());
      listStatus.append(icon, title, message, retryBtn);
      return;
    }

    if (state.tasks.length === 0) {
      const icon = createElement('div', 'state-icon', '📋');
      icon.setAttribute('aria-hidden', 'true');

      if (state.filter) {
        const label = STATUS_META[state.filter] ? STATUS_META[state.filter].label : state.filter;
        listStatus.append(
          icon,
          createElement('p', 'state-title', `ไม่พบงานในสถานะ "${label}"`),
          createElement('p', '', 'ลองเปลี่ยนตัวกรองหรือแสดงงานทั้งหมด')
        );
        const showAllBtn = createElement('button', 'btn btn-secondary btn-sm', 'แสดงงานทั้งหมด');
        showAllBtn.type = 'button';
        showAllBtn.addEventListener('click', clearFilters);
        listStatus.append(showAllBtn);
      } else {
        listStatus.append(
          icon,
          createElement('p', 'state-title', 'ยังไม่มีงาน'),
          createElement('p', '', 'เริ่มต้นด้วยการเพิ่มงานแรกจากฟอร์มด้านบน')
        );
      }
      return;
    }

    const fragment = document.createDocumentFragment();
    state.tasks.forEach((task) => fragment.append(createTaskCard(task)));
    taskList.replaceChildren(fragment);
    taskList.hidden = false;
  }

  function buildStatusOptions(select) {
    Object.entries(STATUS_META).forEach(([value, meta]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = meta.label;
      select.append(option);
    });
  }

  function createTaskCard(task) {
    const card = taskTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.id = String(task.id);
    card.dataset.status = task.status;
    card.classList.toggle('is-editing', state.editingId === task.id);

    const meta = STATUS_META[task.status] || { label: task.status, badgeClass: '' };

    card.querySelector('.task-title').textContent = task.title;

    const badge = card.querySelector('.badge');
    badge.textContent = meta.label;
    if (meta.badgeClass) badge.classList.add(meta.badgeClass);

    const description = card.querySelector('.task-description');
    if (task.description) {
      description.textContent = task.description;
      description.hidden = false;
    }

    const due = card.querySelector('.due');
    if (task.due_date) {
      const overdue = isOverdue(task);
      due.textContent = `ครบกำหนด ${formatDate(task.due_date)}${overdue ? ' · เลยกำหนด' : ''}`;
      due.classList.toggle('is-overdue', overdue);
      due.hidden = false;
    }

    card.querySelector('.created').textContent = `สร้างเมื่อ ${formatDateTime(task.created_at)}`;

    const statusSelect = card.querySelector('.status-select');
    buildStatusOptions(statusSelect);
    statusSelect.value = task.status;
    statusSelect.setAttribute('aria-label', `เปลี่ยนสถานะของ ${task.title}`);
    statusSelect.addEventListener('change', () =>
      handleStatusChange(task, statusSelect)
    );

    const editBtn = card.querySelector('.edit-btn');
    editBtn.addEventListener('click', () => startEdit(task));

    const deleteBtn = card.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', () => deleteTask(task, deleteBtn));

    return card;
  }

  // ---------------------------------------------------------------------------
  // Filters / sorting
  // ---------------------------------------------------------------------------

  function syncToolbar() {
    filterButtons.forEach((button) => {
      const active = (button.dataset.filter || '') === state.filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    sortSelect.value = `${state.sort}:${state.order}`;

    const isDefault =
      state.filter === DEFAULT_FILTERS.filter &&
      state.sort === DEFAULT_FILTERS.sort &&
      state.order === DEFAULT_FILTERS.order;
    clearFiltersBtn.hidden = isDefault;
  }

  function clearFilters() {
    state.filter = DEFAULT_FILTERS.filter;
    state.sort = DEFAULT_FILTERS.sort;
    state.order = DEFAULT_FILTERS.order;
    syncToolbar();
    loadTasks();
  }

  // ---------------------------------------------------------------------------
  // Form
  // ---------------------------------------------------------------------------

  function setSubmitting(busy) {
    state.submitting = busy;
    submitBtn.disabled = busy;
    cancelEditBtn.disabled = busy;
    submitBtn.textContent = busy
      ? FORM_COPY.busy
      : state.editingId
        ? FORM_COPY.editSubmit
        : FORM_COPY.createSubmit;
  }

  function clearInvalidFields() {
    [titleInput, descriptionInput, statusInput, dueDateInput].forEach((input) => {
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
    });
  }

  function clearFormError() {
    formErrorEl.textContent = '';
    formErrorEl.hidden = true;
    clearInvalidFields();
  }

  function showFormError(message, details = []) {
    formErrorEl.textContent = message;
    formErrorEl.hidden = false;
    clearInvalidFields();
    details.forEach((detail) => {
      if (!detail || !detail.field) return;
      const input = form.elements.namedItem(detail.field);
      if (input && input.classList) {
        input.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
      }
    });
  }

  function setFormMode(task) {
    if (task) {
      state.editingId = task.id;
      formHeading.textContent = FORM_COPY.editTitle;
      cancelEditBtn.hidden = false;
      titleInput.value = task.title;
      descriptionInput.value = task.description || '';
      statusInput.value = task.status;
      dueDateInput.value = task.due_date || '';
    } else {
      state.editingId = null;
      form.reset();
      statusInput.value = 'todo';
      formHeading.textContent = FORM_COPY.createTitle;
      cancelEditBtn.hidden = true;
    }
    clearFormError();
    setSubmitting(false);
  }

  function startEdit(task) {
    setFormMode(task);
    renderList();
    formPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    titleInput.focus({ preventScroll: true });
  }

  function cancelEdit() {
    setFormMode(null);
    renderList();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (state.submitting) return;

    clearFormError();

    const payload = {
      title: titleInput.value,
      description: descriptionInput.value.trim() === '' ? null : descriptionInput.value,
      status: statusInput.value,
      due_date: dueDateInput.value || null,
    };

    const editingId = state.editingId;
    setSubmitting(true);

    try {
      if (editingId) {
        await apiRequest(`/api/tasks/${editingId}`, { method: 'PUT', body: payload });
        setFormMode(null);
        showToast('บันทึกการแก้ไขแล้ว');
      } else {
        await apiRequest('/api/tasks', { method: 'POST', body: payload });
        setFormMode(null);
        // If the new task does not match the active filter, show all tasks so
        // the user can see what they just created.
        if (state.filter && state.filter !== payload.status) {
          state.filter = DEFAULT_FILTERS.filter;
          syncToolbar();
        }
        showToast('เพิ่มงานแล้ว');
      }
      await loadTasks({ showLoading: false });
    } catch (error) {
      const details = Array.isArray(error.details) ? error.details : [];
      const detailText = details
        .map((detail) => detail.message)
        .filter(Boolean)
        .join(' · ');
      showFormError(detailText || friendlyMessage(error), details);
      setSubmitting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Task actions
  // ---------------------------------------------------------------------------

  async function handleStatusChange(task, select) {
    const previousStatus = task.status;
    select.disabled = true;

    try {
      const updated = await apiRequest(`/api/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: { status: select.value },
      });
      if (state.editingId === task.id && updated) {
        statusInput.value = updated.status;
      }
      showToast('อัปเดตสถานะแล้ว');
      await loadTasks({ showLoading: false });
    } catch (error) {
      select.value = previousStatus;
      select.disabled = false;
      showToast(friendlyMessage(error), 'error');
    }
  }

  async function deleteTask(task, button) {
    const confirmed = window.confirm(
      `ต้องการลบงาน "${task.title}" หรือไม่?\nการลบไม่สามารถย้อนกลับได้`
    );
    if (!confirmed) return;

    button.disabled = true;
    try {
      await apiRequest(`/api/tasks/${task.id}`, { method: 'DELETE' });
      if (state.editingId === task.id) {
        setFormMode(null);
      }
      showToast(`ลบงาน "${truncate(task.title, 40)}" แล้ว`);
      await loadTasks({ showLoading: false });
    } catch (error) {
      button.disabled = false;
      showToast(friendlyMessage(error), 'error');
    }
  }

  // ---------------------------------------------------------------------------
  // Event bindings & init
  // ---------------------------------------------------------------------------

  form.addEventListener('submit', handleSubmit);
  cancelEditBtn.addEventListener('click', cancelEdit);

  form.addEventListener('input', (event) => {
    const target = event.target;
    if (target && target.classList) {
      target.classList.remove('is-invalid');
      target.removeAttribute('aria-invalid');
    }
  });
  form.addEventListener('change', (event) => {
    const target = event.target;
    if (target && target.classList) {
      target.classList.remove('is-invalid');
      target.removeAttribute('aria-invalid');
    }
  });

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.filter || '';
      if (value === state.filter) return;
      state.filter = value;
      syncToolbar();
      loadTasks();
    });
  });

  sortSelect.addEventListener('change', () => {
    const [sort, order] = sortSelect.value.split(':');
    state.sort = sort === 'due_date' ? 'due_date' : 'created_at';
    state.order = order === 'asc' ? 'asc' : 'desc';
    syncToolbar();
    loadTasks();
  });

  clearFiltersBtn.addEventListener('click', clearFilters);

  setFormMode(null);
  syncToolbar();
  loadTasks();
})();
