(() => {
  "use strict";

  const STORAGE_KEY = "todolist.tasks.v1";
  const STATUSES = ["todo", "process", "done"];
  const PRIORITY_ORDER = {
    high: 0,
    medium: 1,
    low: 2,
  };
  const PRIORITY_LABELS = {
    high: "High",
    medium: "Medium",
    low: "Low",
  };
  const CATEGORY_LABELS = {
    work: "工作",
    life: "生活",
  };

  // DOM references
  const todayDateEl = document.getElementById("today-date");
  const pendingCountEl = document.getElementById("pending-count");
  const taskForm = document.getElementById("task-form");
  const taskInput = document.getElementById("task-input");
  const assigneeInput = document.getElementById("assignee-input");
  const prioritySelect = document.getElementById("priority-select");
  const dueDateInput = document.getElementById("due-date-input");
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const countAllEl = document.getElementById("count-all");
  const countWorkEl = document.getElementById("count-work");
  const countLifeEl = document.getElementById("count-life");
  const boardEl = document.querySelector(".board");
  const columnEls = Array.from(document.querySelectorAll(".column"));
  const listEls = {
    todo: document.getElementById("list-todo"),
    process: document.getElementById("list-process"),
    done: document.getElementById("list-done"),
  };
  const statusCountEls = {
    todo: document.getElementById("count-status-todo"),
    process: document.getElementById("count-status-process"),
    done: document.getElementById("count-status-done"),
  };
  const summaryTextEl = document.getElementById("summary-text");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");

  let tasks = loadTasks();
  let currentFilter = "all";
  let draggedTaskId = null;

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatTodayDate() {
    try {
      return new Intl.DateTimeFormat("zh-Hant", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short",
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString("zh-TW");
    }
  }

  function isValidStatus(value) {
    return STATUSES.includes(value);
  }

  function isValidPriority(value) {
    return Object.prototype.hasOwnProperty.call(PRIORITY_ORDER, value);
  }

  function isValidDueDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  function getLocalTodayKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDueDate(dateStr) {
    return dateStr.split("-").join("/");
  }

  function isDueTodayOrOverdue(dateStr) {
    return dateStr <= getLocalTodayKey();
  }

  function normalizeTask(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    if (!title) return null;

    const category = raw.category === "life" ? "life" : "work";
    const priority = isValidPriority(raw.priority) ? raw.priority : "medium";
    const assignee = typeof raw.assignee === "string" ? raw.assignee.trim() : "";
    const dueDate = isValidDueDate(raw.dueDate) ? raw.dueDate : "";
    const id = typeof raw.id === "string" && raw.id ? raw.id : generateId();
    const status = isValidStatus(raw.status)
      ? raw.status
      : raw.completed
        ? "done"
        : "todo";
    const completed = status === "done";
    const createdAt = typeof raw.createdAt === "number" ? raw.createdAt : Date.now();

    return { id, title, assignee, category, priority, dueDate, status, completed, createdAt };
  }

  function loadTasks() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeTask).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota or privacy mode errors gracefully.
    }
  }

  function addTask(title, category, assignee, priority, dueDate) {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const newTask = {
      id: generateId(),
      title: cleanTitle,
      assignee: assignee.trim(),
      category: category === "life" ? "life" : "work",
      priority: isValidPriority(priority) ? priority : "medium",
      dueDate: isValidDueDate(dueDate) ? dueDate : "",
      status: "todo",
      completed: false,
      createdAt: Date.now(),
    };

    tasks.unshift(newTask);
    saveTasks();
    render();
  }

  function moveTaskToStatus(id, targetStatus) {
    if (!isValidStatus(targetStatus)) return;
    const index = tasks.findIndex((item) => item.id === id);
    if (index === -1) return;

    const task = tasks[index];
    if (task.status === targetStatus) return;

    task.status = targetStatus;
    task.completed = targetStatus === "done";

    // Place moved task at the top of its target column
    tasks.splice(index, 1);
    tasks.unshift(task);

    saveTasks();
    render();
  }

  function toggleTask(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    const nextStatus = task.status === "done" ? "todo" : "done";
    moveTaskToStatus(id, nextStatus);
  }

  function deleteTask(id) {
    tasks = tasks.filter((item) => item.id !== id);
    saveTasks();
    render();
  }

  function clearCompleted() {
    const nextTasks = tasks.filter((item) => item.status !== "done");
    if (nextTasks.length === tasks.length) return;
    tasks = nextTasks;
    saveTasks();
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === "all") return tasks;
    return tasks.filter((task) => task.category === currentFilter);
  }

  function createSvgIcon(pathData, className) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", pathData);
    svg.appendChild(path);
    return svg;
  }

  function createEmptyColumnPlaceholder() {
    const li = document.createElement("li");
    li.className = "column-empty";
    li.textContent = "拖曳任務至此";
    return li;
  }

  function createTaskElement(task) {
    const isDone = task.status === "done";
    const li = document.createElement("li");
    li.className = isDone ? "task-item completed" : "task-item";
    li.dataset.id = task.id;
    li.draggable = true;

    // Checkbox (quick move between To-do and done)
    const checkboxLabel = document.createElement("label");
    checkboxLabel.className = "checkbox-label";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = isDone;
    checkbox.setAttribute("aria-label", `標記「${task.title}」為${isDone ? "未完成" : "已完成"}`);
    checkboxLabel.appendChild(checkbox);

    // Body (title + metadata)
    const body = document.createElement("div");
    body.className = "task-body";

    const titleEl = document.createElement("p");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const priorityTag = document.createElement("span");
    priorityTag.className = `priority-tag priority-${task.priority}`;
    const priorityDot = document.createElement("i");
    priorityDot.className = "dot";
    priorityDot.setAttribute("aria-hidden", "true");
    priorityTag.appendChild(priorityDot);
    priorityTag.appendChild(document.createTextNode(PRIORITY_LABELS[task.priority] || "Medium"));
    meta.appendChild(priorityTag);

    const categoryTag = document.createElement("span");
    categoryTag.className = `category-tag category-${task.category}`;
    const dot = document.createElement("i");
    dot.className = `dot dot-${task.category}`;
    dot.setAttribute("aria-hidden", "true");
    categoryTag.appendChild(dot);
    categoryTag.appendChild(document.createTextNode(CATEGORY_LABELS[task.category] || "工作"));
    meta.appendChild(categoryTag);

    if (task.assignee) {
      const assigneeTag = document.createElement("span");
      assigneeTag.className = "assignee-tag";
      const userIcon = createSvgIcon(
        "M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z",
        "icon"
      );
      assigneeTag.appendChild(userIcon);
      assigneeTag.appendChild(document.createTextNode(task.assignee));
      meta.appendChild(assigneeTag);
    }

    if (task.dueDate) {
      const dueDateTag = document.createElement("span");
      dueDateTag.className = isDueTodayOrOverdue(task.dueDate)
        ? "due-date-tag is-urgent"
        : "due-date-tag";
      const calendarIcon = createSvgIcon(
        "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14Zm0-12H5V6h14Z",
        "icon"
      );
      dueDateTag.appendChild(calendarIcon);
      dueDateTag.appendChild(document.createTextNode(formatDueDate(task.dueDate)));
      meta.appendChild(dueDateTag);
    }

    body.appendChild(titleEl);
    body.appendChild(meta);

    // Delete button
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.setAttribute("aria-label", `刪除「${task.title}」`);
    deleteBtn.appendChild(
      createSvgIcon("M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.29 19.71 2.88 18.3 9.17 12 2.88 5.71 4.29 4.29 10.59 10.6l6.3-6.31Z", "icon")
    );

    // Drag events
    li.addEventListener("dragstart", (event) => {
      draggedTaskId = task.id;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
      }
      requestAnimationFrame(() => {
        li.classList.add("dragging");
      });
    });

    li.addEventListener("dragend", () => {
      draggedTaskId = null;
      li.classList.remove("dragging");
      columnEls.forEach((col) => col.classList.remove("drag-over"));
    });

    li.appendChild(checkboxLabel);
    li.appendChild(body);
    li.appendChild(deleteBtn);
    return li;
  }

  function render() {
    const total = tasks.length;
    const workCount = tasks.filter((task) => task.category === "work").length;
    const lifeCount = tasks.filter((task) => task.category === "life").length;
    const doneCount = tasks.filter((task) => task.status === "done").length;
    const pendingCount = total - doneCount;

    pendingCountEl.textContent = String(pendingCount);
    countAllEl.textContent = String(total);
    countWorkEl.textContent = String(workCount);
    countLifeEl.textContent = String(lifeCount);
    summaryTextEl.textContent = `已完成 ${doneCount} / 共 ${total} 項`;
    clearCompletedBtn.disabled = doneCount === 0;

    filterButtons.forEach((btn) => {
      const isActive = btn.dataset.filter === currentFilter;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    const filteredTasks = getFilteredTasks();

    STATUSES.forEach((status) => {
      const listEl = listEls[status];
      const countEl = statusCountEls[status];
      const columnTasks = filteredTasks
        .filter((task) => task.status === status)
        .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

      countEl.textContent = String(columnTasks.length);

      const fragment = document.createDocumentFragment();
      if (columnTasks.length === 0) {
        fragment.appendChild(createEmptyColumnPlaceholder());
      } else {
        columnTasks.forEach((task) => {
          fragment.appendChild(createTaskElement(task));
        });
      }
      listEl.replaceChildren(fragment);
    });
  }

  // Event bindings
  taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const selectedCategory = taskForm.querySelector('input[name="category"]:checked')?.value || "work";
    const selectedPriority = prioritySelect.value || "medium";
    addTask(taskInput.value, selectedCategory, assigneeInput.value, selectedPriority, dueDateInput.value);
    taskInput.value = "";
    dueDateInput.value = "";
    taskInput.focus();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextFilter = btn.dataset.filter;
      if (!nextFilter || nextFilter === currentFilter) return;
      currentFilter = nextFilter;
      render();
    });
  });

  boardEl.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains("task-checkbox")) return;
    const item = target.closest(".task-item");
    if (!item || !item.dataset.id) return;
    toggleTask(item.dataset.id);
  });

  boardEl.addEventListener("click", (event) => {
    const deleteBtn = event.target instanceof Element ? event.target.closest(".delete-btn") : null;
    if (!deleteBtn) return;
    const item = deleteBtn.closest(".task-item");
    if (!item || !item.dataset.id) return;
    deleteTask(item.dataset.id);
  });

  // Column drag-and-drop listeners
  columnEls.forEach((column) => {
    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      column.classList.add("drag-over");
    });

    column.addEventListener("dragleave", (event) => {
      if (event.relatedTarget && column.contains(event.relatedTarget)) return;
      column.classList.remove("drag-over");
    });

    column.addEventListener("drop", (event) => {
      event.preventDefault();
      column.classList.remove("drag-over");
      const targetStatus = column.dataset.status;
      const droppedId = event.dataTransfer?.getData("text/plain") || draggedTaskId;
      draggedTaskId = null;
      if (!droppedId || !targetStatus) return;
      moveTaskToStatus(droppedId, targetStatus);
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);

  // Init
  todayDateEl.textContent = formatTodayDate();
  render();
})();
