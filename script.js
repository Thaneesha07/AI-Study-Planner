/* ================================================
   AI STUDY PLANNER — script.js
   All the app logic lives here.
   Sections:
     1. Data & State
     2. Motivational Quotes
     3. Subjects (Add / Delete / Render)
     4. Tasks    (Add / Delete / Toggle / Render)
     5. Filtering & Searching
     6. Stats Bar
     7. Toast Notifications
     8. Helpers
     9. Init (runs on page load)
================================================ */

/* ------------------------------------------------
   1. DATA & STATE
   We store subjects and tasks in arrays.
   localStorage keeps data even after page refresh.
------------------------------------------------ */

// Load saved subjects from browser storage, or start with an empty array
let subjects = JSON.parse(localStorage.getItem('sp_subjects')) || [];

// Load saved tasks from browser storage, or start with an empty array
let tasks    = JSON.parse(localStorage.getItem('sp_tasks'))    || [];

// Which filter is currently active: 'all' | 'pending' | 'completed' | 'overdue'
let currentFilter = 'all';

/* ------------------------------------------------
   SAVE to localStorage
   Call these after every change so data persists.
------------------------------------------------ */
function saveData() {
  localStorage.setItem('sp_subjects', JSON.stringify(subjects));
  localStorage.setItem('sp_tasks',    JSON.stringify(tasks));
}

/* ------------------------------------------------
   2. MOTIVATIONAL QUOTES
   A random quote is shown in the header on load
------------------------------------------------ */
const quotes = [
  "The secret of getting ahead is getting started. — Mark Twain",
  "Small daily improvements lead to stunning results.",
  "Don't watch the clock; do what it does. Keep going. — Sam Levenson",
  "Study hard, dream big, achieve more! 🚀",
  "Believe you can and you're halfway there. — Theodore Roosevelt",
  "Success is the sum of small efforts repeated day in and day out.",
  "Push yourself, because no one else is going to do it for you.",
  "Great things never come from comfort zones.",
];

// Pick a random quote and display it in the header
function loadQuote() {
  const randomIndex = Math.floor(Math.random() * quotes.length);
  document.getElementById('quoteText').textContent = quotes[randomIndex];
}

/* ------------------------------------------------
   3. SUBJECTS — Add, Delete, Render
------------------------------------------------ */

/**
 * addSubject()
 * Reads the subject name & color from the form,
 * creates a subject object, saves it, and refreshes the UI.
 */
function addSubject() {
  // Get values from the inputs
  const nameInput  = document.getElementById('subjectName');
  const colorInput = document.getElementById('subjectColor');

  const name  = nameInput.value.trim();
  const color = colorInput.value;

  // Validate: name must not be empty
  if (!name) {
    showToast('⚠️ Please enter a subject name!');
    nameInput.focus();
    return;
  }

  // Prevent duplicate subject names (case-insensitive)
  const duplicate = subjects.find(s => s.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    showToast('⚠️ This subject already exists!');
    return;
  }

  // Build the subject object
  const subject = {
    id:    Date.now(),      // Unique ID based on timestamp
    name:  name,
    color: color,
  };

  // Add to our array and save
  subjects.push(subject);
  saveData();

  // Refresh the subject list in the sidebar and the dropdown
  renderSubjects();
  populateSubjectDropdown();

  // Clear the input
  nameInput.value = '';

  showToast(`✅ Subject "${name}" added!`);
}

/**
 * deleteSubject(id)
 * Removes a subject by its ID.
 * Also removes all tasks that belong to that subject.
 */
function deleteSubject(id) {
  // Find the subject name for the toast message
  const subject = subjects.find(s => s.id === id);
  if (!subject) return;

  // Confirm before deleting
  if (!confirm(`Delete subject "${subject.name}" and all its tasks?`)) return;

  // Remove subject from the array
  subjects = subjects.filter(s => s.id !== id);

  // Remove tasks that belong to this subject
  tasks = tasks.filter(t => t.subjectId !== id);

  saveData();

  // Refresh all UI
  renderSubjects();
  populateSubjectDropdown();
  renderTasks();
  updateStats();

  showToast(`🗑️ "${subject.name}" deleted.`);
}

/**
 * renderSubjects()
 * Rebuilds the subject list shown in the left sidebar.
 */
function renderSubjects() {
  const list = document.getElementById('subjectList');

  // If no subjects, show the hint text
  if (subjects.length === 0) {
    list.innerHTML = '<li class="empty-hint">No subjects yet. Add one above!</li>';
    return;
  }

  // Build HTML for each subject
  list.innerHTML = subjects.map(subject => `
    <li class="subject-item">
      <span class="subject-dot" style="background:${subject.color}"></span>
      <span class="subject-name-label">${escapeHTML(subject.name)}</span>
      <button class="subject-delete" onclick="deleteSubject(${subject.id})" title="Delete subject">✕</button>
    </li>
  `).join('');
}

/**
 * populateSubjectDropdown()
 * Fills the <select> in the "Add Task" form with current subjects.
 */
function populateSubjectDropdown() {
  const select = document.getElementById('taskSubject');

  // Keep the default placeholder option
  select.innerHTML = '<option value="">-- Select Subject --</option>';

  // Add one <option> per subject
  subjects.forEach(subject => {
    const option = document.createElement('option');
    option.value = subject.id;
    option.textContent = subject.name;
    select.appendChild(option);
  });
}

/* ------------------------------------------------
   4. TASKS — Add, Delete, Toggle, Render
------------------------------------------------ */

/**
 * addTask()
 * Reads task details from the form, validates, saves.
 */
function addTask() {
  // Get all form values
  const subjectId = parseInt(document.getElementById('taskSubject').value);
  const taskName  = document.getElementById('taskName').value.trim();
  const deadline  = document.getElementById('taskDeadline').value;
  const priority  = document.getElementById('taskPriority').value;

  // Validate: must have subject
  if (!subjectId) {
    showToast('⚠️ Please select a subject!');
    return;
  }

  // Validate: must have task name
  if (!taskName) {
    showToast('⚠️ Please enter a task description!');
    document.getElementById('taskName').focus();
    return;
  }

  // Validate: must have a deadline
  if (!deadline) {
    showToast('⚠️ Please set a deadline!');
    return;
  }

  // Build the task object
  const task = {
    id:        Date.now(),     // Unique ID
    subjectId: subjectId,      // Links to a subject
    name:      taskName,
    deadline:  deadline,       // Format: "YYYY-MM-DD"
    priority:  priority,
    completed: false,          // All new tasks start as incomplete
    createdAt: new Date().toISOString(),
  };

  // Add to the array and save
  tasks.push(task);
  saveData();

  // Re-render the task grid and stats
  renderTasks();
  updateStats();

  // Clear the form fields (except subject, which user likely wants to keep)
  document.getElementById('taskName').value = '';
  document.getElementById('taskDeadline').value = '';

  showToast('✅ Task added!');
}

/**
 * deleteTask(id)
 * Removes a task by its ID.
 */
function deleteTask(id) {
  // Remove from the array
  tasks = tasks.filter(t => t.id !== id);
  saveData();
  renderTasks();
  updateStats();
  showToast('🗑️ Task deleted.');
}

/**
 * toggleTask(id)
 * Flips the completed status of a task (done ↔ not done).
 */
function toggleTask(id) {
  // Find the task and flip its completed flag
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  task.completed = !task.completed;
  saveData();
  renderTasks();
  updateStats();

  // Show appropriate message
  if (task.completed) {
    showToast('🎉 Task marked as complete!');
  } else {
    showToast('↩️ Task marked as incomplete.');
  }
}

/**
 * renderTasks()
 * Rebuilds the task cards in the dashboard grid.
 * Applies the current filter and search query.
 */
function renderTasks() {
  const grid       = document.getElementById('taskGrid');
  const emptyState = document.getElementById('emptyState');
  const searchVal  = document.getElementById('searchInput').value.toLowerCase();
  const today      = getTodayString(); // "YYYY-MM-DD"

  // Start with all tasks
  let filtered = [...tasks];

  // Apply search filter (matches task name or subject name)
  if (searchVal) {
    filtered = filtered.filter(task => {
      const subject = subjects.find(s => s.id === task.subjectId);
      const subjectName = subject ? subject.name.toLowerCase() : '';
      return task.name.toLowerCase().includes(searchVal) || subjectName.includes(searchVal);
    });
  }

  // Apply status filter based on currentFilter value
  if (currentFilter === 'completed') {
    filtered = filtered.filter(t => t.completed);
  } else if (currentFilter === 'pending') {
    filtered = filtered.filter(t => !t.completed && t.deadline >= today);
  } else if (currentFilter === 'overdue') {
    filtered = filtered.filter(t => !t.completed && t.deadline < today);
  }
  // 'all' shows everything

  // Sort: overdue first → pending → completed
  filtered.sort((a, b) => {
    const aOverdue = !a.completed && a.deadline < today;
    const bOverdue = !b.completed && b.deadline < today;
    if (aOverdue && !bOverdue) return -1;
    if (!aOverdue && bOverdue)  return 1;
    // Among non-overdue, sort by deadline ascending
    return a.deadline.localeCompare(b.deadline);
  });

  // Clear grid (but keep the emptyState element)
  // Remove all .task-card elements
  grid.querySelectorAll('.task-card').forEach(el => el.remove());

  // Show/hide empty state
  if (filtered.length === 0) {
    emptyState.style.display = 'block';
    return;
  } else {
    emptyState.style.display = 'none';
  }

  // Build and insert a card for each task
  filtered.forEach(task => {
    const card = buildTaskCard(task, today);
    grid.appendChild(card);
  });
}

/**
 * buildTaskCard(task, today)
 * Creates a single task card DOM element and returns it.
 *
 * @param {Object} task  - The task data object
 * @param {string} today - Today's date as "YYYY-MM-DD"
 * @returns {HTMLElement} The card element
 */
function buildTaskCard(task, today) {
  // Find the associated subject to get name + color
  const subject    = subjects.find(s => s.id === task.subjectId);
  const subjectName  = subject ? subject.name : 'Unknown';
  const subjectColor = subject ? subject.color : '#6c63ff';

  // Determine card status classes
  const isOverdue   = !task.completed && task.deadline < today;
  const statusClass = task.completed ? 'completed' : (isOverdue ? 'overdue' : '');

  // Format deadline nicely: "Mon, 14 Jul 2025"
  const deadlineFormatted = formatDate(task.deadline);

  // Deadline label with emoji
  let deadlineLabel = `📅 Due: ${deadlineFormatted}`;
  if (task.completed)   deadlineLabel = `✅ Done · Due: ${deadlineFormatted}`;
  if (isOverdue)        deadlineLabel = `⚠️ Overdue · Was: ${deadlineFormatted}`;

  // Create the card element
  const card = document.createElement('div');
  card.className = `task-card ${statusClass}`;
  // CSS var for the colored top strip
  card.style.setProperty('--card-color', subjectColor);

  // Build inner HTML
  card.innerHTML = `
    <!-- Top row: subject badge + priority badge -->
    <div class="card-top">
      <span class="subject-badge" style="background:${subjectColor}">${escapeHTML(subjectName)}</span>
      <span class="priority-badge priority-${task.priority}">
        ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
      </span>
    </div>

    <!-- Task name -->
    <p class="task-name">${escapeHTML(task.name)}</p>

    <!-- Deadline line -->
    <p class="task-deadline">${deadlineLabel}</p>

    <!-- Actions: mark complete + delete -->
    <div class="card-actions">
      <label class="check-label">
        <input
          type="checkbox"
          ${task.completed ? 'checked' : ''}
          onchange="toggleTask(${task.id})"
        />
        ${task.completed ? 'Completed! 🎉' : 'Mark done'}
      </label>
      <button class="btn btn-danger" onclick="deleteTask(${task.id})">🗑 Delete</button>
    </div>
  `;

  return card;
}

/* ------------------------------------------------
   5. FILTERING & SEARCHING
------------------------------------------------ */

/**
 * filterTasks(filter, buttonEl)
 * Changes the active filter and re-renders.
 *
 * @param {string}      filter   - 'all' | 'pending' | 'completed' | 'overdue'
 * @param {HTMLElement} buttonEl - The filter button that was clicked
 */
function filterTasks(filter, buttonEl) {
  currentFilter = filter;

  // Remove 'active' class from all filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));

  // Add 'active' to the clicked button
  buttonEl.classList.add('active');

  // Re-render with new filter
  renderTasks();
}

/* ------------------------------------------------
   6. STATS BAR — Update the 4 summary numbers
------------------------------------------------ */

/**
 * updateStats()
 * Counts totals and updates the stat number elements.
 */
function updateStats() {
  const today = getTodayString();

  const total     = tasks.length;
  const done      = tasks.filter(t => t.completed).length;
  const pending   = tasks.filter(t => !t.completed && t.deadline >= today).length;
  const overdue   = tasks.filter(t => !t.completed && t.deadline < today).length;

  // Update DOM elements
  document.getElementById('totalTasks').textContent   = total;
  document.getElementById('doneTasks').textContent    = done;
  document.getElementById('pendingTasks').textContent = pending;
  document.getElementById('overdueTasks').textContent = overdue;
}

/* ------------------------------------------------
   7. TOAST NOTIFICATIONS
   A small popup message shown briefly
------------------------------------------------ */

let toastTimer = null; // Keeps track of hide timeout

/**
 * showToast(message)
 * Displays a toast notification with the given message.
 *
 * @param {string} message - The text to display
 */
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;

  // Add the 'show' class to make it visible
  toast.classList.add('show');

  // Clear any existing hide timer
  if (toastTimer) clearTimeout(toastTimer);

  // Hide the toast after 2.5 seconds
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}

/* ------------------------------------------------
   8. HELPERS
   Small utility functions used throughout the code
------------------------------------------------ */

/**
 * getTodayString()
 * Returns today's date as a "YYYY-MM-DD" string.
 * This format matches the <input type="date"> value format.
 */
function getTodayString() {
  const d = new Date();
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * formatDate(dateStr)
 * Converts "YYYY-MM-DD" to a readable format like "Mon, 14 Jul 2025".
 *
 * @param  {string} dateStr - e.g. "2025-07-14"
 * @returns {string}         e.g. "Mon, 14 Jul 2025"
 */
function formatDate(dateStr) {
  // Adding T00:00:00 avoids timezone shifting the date by a day
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day:     'numeric',
    month:   'short',
    year:    'numeric',
  });
}

/**
 * escapeHTML(str)
 * Prevents XSS by converting special characters to HTML entities.
 * Always use this before inserting user input into innerHTML!
 *
 * @param  {string} str - Raw user input string
 * @returns {string}     Safe HTML string
 */
function escapeHTML(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/* ------------------------------------------------
   9. INIT — Runs once when the page loads
------------------------------------------------ */

/**
 * init()
 * Sets everything up when the page first loads.
 */
function init() {
  // Show a motivational quote in the header
  loadQuote();

  // Set the minimum date on the deadline picker to today
  // (prevents users from accidentally picking past dates)
  document.getElementById('taskDeadline').min = getTodayString();

  // Render subjects in the sidebar
  renderSubjects();

  // Populate the subject dropdown in the task form
  populateSubjectDropdown();

  // Render existing tasks (loaded from localStorage)
  renderTasks();

  // Update the stats bar numbers
  updateStats();
}

// Run init when the page is fully loaded
document.addEventListener('DOMContentLoaded', init);