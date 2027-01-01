// ==========================================
// STUDY MATERIAL (6TH SEM)
// Main application engine
// ==========================================

const SUBJECTS = {
  AC: "Analog Circuits",
  DC: "Digital Communication",
  DIP: "Digital Image Processing",
  WSN: "Wireless Sensor Networks",
  BCFV: "Basic Concepts of Film & Video Editing",
  MDM: "MDM",
  OTHERS: "Other's"
};

const TRACKER_SUBJECTS = ["AC", "DC", "DIP", "WSN", "BCFV", "MDM"];

// ==========================================
// DATABASE - OFFLINE FILE STORAGE
// ==========================================

const DB_NAME = "StudyMaterialDatabase";
const DB_VERSION = 1;
let db;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains("files")) {
        database.createObjectStore("files", {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = event => {
      db = event.target.result;
      resolve(db);
    };

    request.onerror = () => reject(request.error);
  });
}

function getAllFiles() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("files", "readonly");
    const request = transaction.objectStore("files").getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveFile(record) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("files", "readwrite");
    const request = transaction.objectStore("files").add(record);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function updateFile(record) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("files", "readwrite");
    const request = transaction.objectStore("files").put(record);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
// ==========================================
// RENAME FILE (APP DISPLAY NAME ONLY)
// ==========================================

async function renameStoredFile(id) {
  const file = allFiles.find(item => item.id === id);
  if (!file) return;

  const currentName = file.customName || file.name;

  const newName = prompt("Enter a new display name:", currentName);

  if (newName === null) return;

  const cleanedName = newName.trim();

  if (!cleanedName) {
    notify("Name cannot be empty.");
    return;
  }

  file.customName = cleanedName;

  try {
    await updateFile(file);
    await refreshFiles();

    renderSubjectFiles();
    renderHomeSearch();
    renderRecentFiles();

    notify("Document renamed successfully!");
  } catch (error) {
    console.error(error);
    notify("Unable to rename document.");
  }
}
function deleteFile(id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("files", "readwrite");
    const request = transaction.objectStore("files").delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Ask browser to preserve local data where supported.
async function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    try {
      const granted = await navigator.storage.persist();
      console.log("Persistent storage:", granted);
    } catch (error) {
      console.log("Persistent storage unavailable.");
    }
  }
}

// ==========================================
// GENERAL HELPERS
// ==========================================

let currentSubject = null;
let allFiles = [];

const $ = id => document.getElementById(id);

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(date) {
  if (!date) return "Never opened";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";

  return (bytes / 1048576).toFixed(2) + " MB";
}

function notify(message) {
  let toast = $("appToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "appToast";
    document.body.appendChild(toast);

    Object.assign(toast.style, {
      position: "fixed",
      bottom: "85px",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#263449",
      color: "white",
      padding: "13px 20px",
      borderRadius: "12px",
      zIndex: "100",
      fontSize: "12px",
      boxShadow: "0 5px 25px #0008",
      maxWidth: "90%",
      textAlign: "center"
    });
  }

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    toast.style.display = "none";
  }, 2500);
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  $(pageId).classList.add("active");

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  if (pageId === "submissionPage") {
    renderSubmissionTracker();
  }
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// ==========================================
// SUBJECT NAVIGATION
// ==========================================

document.querySelectorAll(".subject-card").forEach(card => {
  card.addEventListener("click", () => {
    openSubject(card.dataset.subject);
  });
});

function openSubject(subject) {
  currentSubject = subject;

  $("subjectTitle").textContent =
    subject + " — " + SUBJECTS[subject];

  $("subjectSearch").value = "";

  showPage("subjectPage");
  renderSubjectFiles();
}

$("backBtn").addEventListener("click", () => {
  currentSubject = null;
  showPage("homePage");
});

// ==========================================
// PROFILE
// ==========================================

$("profileBtn").addEventListener("click", () => {
  $("profilePanel").classList.add("show");
});

$("closeProfile").addEventListener("click", () => {
  $("profilePanel").classList.remove("show");
});

// ==========================================
// FILE UPLOAD
// ==========================================

$("uploadBtn").addEventListener("click", () => {
  $("fileInput").click();
});

$("fileInput").addEventListener("change", async event => {
  const selectedFiles = Array.from(event.target.files || []);

  if (!currentSubject || !selectedFiles.length) return;

  for (const file of selectedFiles) {
    try {
      const record = {
        subject: currentSubject,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        uploadedAt: new Date().toISOString(),
        lastOpenedAt: null,
        blob: file
      };

      await saveFile(record);

    } catch (error) {
      console.error(error);
      notify("Could not save " + file.name);
    }
  }

  await refreshFiles();

  renderSubjectFiles();
  renderHomeSearch();
  renderRecentFiles();

  notify(selectedFiles.length + " file(s) uploaded");

  event.target.value = "";
});

// ==========================================
// SUBJECT FILE DISPLAY
// ==========================================

function renderSubjectFiles() {
  const query = $("subjectSearch").value.toLowerCase().trim();

  const files = allFiles.filter(file =>
    file.subject === currentSubject &&
    file.name.toLowerCase().includes(query)
  );

  const container = $("fileList");

  if (!files.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📂</span>
        <p>No materials found.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = files.map(file => `
    <div class="file-card">
      <strong>${escapeHTML(file.customName || file.name)}</strong>

      <small>Uploaded: ${formatDate(file.uploadedAt)}</small>
      <small>Last opened: ${formatDate(file.lastOpenedAt)}</small>
      <small>${formatSize(file.size)}</small>

      <div class="file-actions">
        <button class="open-file" data-open="${file.id}">
          Open
        </button>

        <button data-download="${file.id}">
          Download
        </button>
<button data-rename="${file.id}">
  Rename
</button>
        <button data-delete="${file.id}">
          Delete
        </button>
      </div>
    </div>
  `).join("");
}

$("subjectSearch").addEventListener("input", renderSubjectFiles);

// ==========================================
// OPEN / DOWNLOAD / DELETE FILES
// ==========================================

$("fileList").addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  const openId = button.dataset.open;
  const downloadId = button.dataset.download;
  const deleteId = button.dataset.delete;
const renameId = button.dataset.rename;
  if (openId !== undefined) {
    await openStoredFile(Number(openId));
  }

  if (downloadId !== undefined) {
    await downloadStoredFile(Number(downloadId));
  }

  if (deleteId !== undefined) {
    const confirmed = confirm("Delete this file permanently?");

    if (confirmed) {
      await deleteFile(Number(deleteId));
      await refreshFiles();

      renderSubjectFiles();
      renderHomeSearch();
      renderRecentFiles();

      notify("File deleted");
    }
  }
  if (renameId !== undefined) {
  await renameStoredFile(Number(renameId));
  }
});

async function openStoredFile(id) {
  const file = allFiles.find(item => item.id === id);
  if (!file) return;

  // Open a blank tab directly from the user click.
  const tab = window.open("about:blank", "_blank");

  if (!tab) {
    notify("Allow pop-ups to open files.");
    return;
  }

  try {
    const url = URL.createObjectURL(file.blob);

    file.lastOpenedAt = new Date().toISOString();

    await updateFile(file);
    await refreshFiles();

    tab.location.href = url;

    // Keep the URL alive while the document is open.
    // The browser releases it when the page is closed.

    renderRecentFiles();
    renderHomeSearch();
    renderSubjectFiles();

  } catch (error) {
    tab.close();
    console.error(error);
    notify("Unable to open this file.");
  }
}

async function downloadStoredFile(id) {
  const file = allFiles.find(item => item.id === id);
  if (!file) return;

  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function refreshFiles() {
  allFiles = await getAllFiles();
}

// ==========================================
// HOME SEARCH
// ==========================================

const homeSearchBox = document.querySelector(
  "#homePage .search-box"
);

const homeResults = document.createElement("div");
homeResults.id = "homeResults";
homeResults.style.marginTop = "15px";

homeSearchBox.insertAdjacentElement("afterend", homeResults);

$("homeSearch").addEventListener("input", renderHomeSearch);

function renderHomeSearch() {
  const query = $("homeSearch").value.toLowerCase().trim();

  const cards = document.querySelectorAll(".subject-card");

  cards.forEach(card => {
    const subject = card.dataset.subject;
    const text = (subject + " " + SUBJECTS[subject]).toLowerCase();

    card.style.display =
      !query || text.includes(query) ? "flex" : "none";
  });

  homeResults.innerHTML = "";

  if (!query) return;

  const matchingFiles = allFiles.filter(file => {
    const subjectName = SUBJECTS[file.subject] || "";

    return (
      file.name.toLowerCase().includes(query) ||
      file.subject.toLowerCase().includes(query) ||
      subjectName.toLowerCase().includes(query)
    );
  });

  if (!matchingFiles.length) {
    homeResults.innerHTML = `
      <div class="empty-state">
        No matching materials found.
      </div>
    `;
    return;
  }

  const heading = document.createElement("h3");
  heading.textContent = "Matching materials";
  heading.style.margin = "15px 0";
  heading.style.fontSize = "14px";

  homeResults.appendChild(heading);

  matchingFiles.forEach(file => {
    const item = document.createElement("div");
    item.className = "file-card";
    item.style.marginBottom = "10px";

    const name = document.createElement("strong");
    name.textContent = file.customName || file.name;

    const subject = document.createElement("small");
    subject.textContent = SUBJECTS[file.subject] || file.subject;

    const date = document.createElement("small");
    date.textContent = "Uploaded: " + formatDate(file.uploadedAt);

    const open = document.createElement("button");
    open.textContent = "Open";
    open.className = "open-file";
    open.style.cssText = "margin-top:10px;padding:9px 15px;border-radius:8px;background:#1d4ed8";

    open.addEventListener("click", () => openStoredFile(file.id));

    item.append(name, subject, date, open);
    homeResults.appendChild(item);
  });
}

// ==========================================
// RECENTLY VIEWED
// ==========================================

function renderRecentFiles() {
  const recent = allFiles
    .filter(file => file.lastOpenedAt)
    .sort((a, b) =>
      new Date(b.lastOpenedAt) - new Date(a.lastOpenedAt)
    )
    .slice(0, 5);

  const container = $("recentFiles");

  if (!recent.length) {
    container.className = "empty-state";
    container.innerHTML = `
      <span>📚</span>
      <p>No recently viewed files yet.</p>
    `;
    return;
  }

  container.className = "file-list";

  container.innerHTML = recent.map(file => `
    <div class="file-card">
      <strong>${escapeHTML(file.customName || file.name)}</strong>
      <small>${escapeHTML(file.subject)} · Last opened: ${formatDate(file.lastOpenedAt)}</small>
      <button class="open-file" data-recent-open="${file.id}"
        style="margin-top:10px;padding:9px 15px;border-radius:8px;background:#1d4ed8">
        Open again
      </button>
    </div>
  `).join("");
}

$("recentFiles").addEventListener("click", event => {
  const button = event.target.closest("[data-recent-open]");
  if (button) openStoredFile(Number(button.dataset.recentOpen));
});

// ==========================================
// SUBMISSION TRACKER DATA
// ==========================================

const TRACKER_KEY = "studyMaterialTrackerV1";

function createDefaultTracker() {
  const tracker = {};

  TRACKER_SUBJECTS.forEach(subject => {
    tracker[subject] = {
      assignments: [],
      practicals: [],
      editing: false
    };
  });

  return tracker;
}

let tracker;

function loadTracker() {
  try {
    const saved = localStorage.getItem(TRACKER_KEY);
    const defaults = createDefaultTracker();

    if (!saved) return defaults;

    const parsed = JSON.parse(saved);

    TRACKER_SUBJECTS.forEach(subject => {
      if (parsed[subject]) {
        defaults[subject].assignments =
          Array.isArray(parsed[subject].assignments)
            ? parsed[subject].assignments
            : [];

        defaults[subject].practicals =
          Array.isArray(parsed[subject].practicals)
            ? parsed[subject].practicals
            : [];
      }
    });

    return defaults;

  } catch (error) {
    console.error(error);
    return createDefaultTracker();
  }
}

function saveTracker() {
  const data = {};

  TRACKER_SUBJECTS.forEach(subject => {
    data[subject] = {
      assignments: tracker[subject].assignments,
      practicals: tracker[subject].practicals
    };
  });

  localStorage.setItem(TRACKER_KEY, JSON.stringify(data));
}

// ==========================================
// SUBMISSION TRACKER DISPLAY
// ==========================================

function renderSubmissionTracker() {
  const container = $("submissionSubjects");

  let total = 0;
  let completed = 0;

  TRACKER_SUBJECTS.forEach(subject => {
    const data = tracker[subject];

    [...data.assignments, ...data.practicals].forEach(task => {
      total++;
      if (task.done) completed++;
    });
  });

  const percentage = total
    ? Math.round((completed / total) * 100)
    : 0;

  $("overallProgress").innerHTML = `
    <div class="file-card" style="margin-top:15px">
      <div style="display:flex;justify-content:space-between">
        <strong>Semester Progress</strong>
        <strong style="color:#60a5fa">${percentage}%</strong>
      </div>

      <div style="height:9px;background:#334155;border-radius:20px;margin:13px 0;overflow:hidden">
        <div style="height:100%;width:${percentage}%;background:linear-gradient(90deg,#3b82f6,#8b5cf6);border-radius:20px"></div>
      </div>

      <small>${completed} of ${total} tasks completed</small>
    </div>
  `;

  container.innerHTML = TRACKER_SUBJECTS.map(subject => {
    const data = tracker[subject];

    const assignmentDone =
      data.assignments.filter(task => task.done).length;

    const practicalDone =
      data.practicals.filter(task => task.done).length;

    const count = data.assignments.length + data.practicals.length;
    const done = assignmentDone + practicalDone;

    const progress = count
      ? Math.round((done / count) * 100)
      : 0;

    const editable = data.editing;

    return `
      <div class="file-card" data-tracker="${subject}">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
          <strong>${subject} — ${escapeHTML(SUBJECTS[subject])}</strong>
          <strong style="color:#60a5fa">${progress}%</strong>
        </div>

        <div style="height:6px;background:#334155;border-radius:20px;margin:12px 0;overflow:hidden">
          <div style="height:100%;width:${progress}%;background:linear-gradient(90deg,#3b82f6,#8b5cf6)"></div>
        </div>

        ${renderTaskGroup(subject, "assignments", data.assignments, editable)}

        ${subject === "AC" || subject === "DC"
          ? renderTaskGroup(subject, "practicals", data.practicals, editable)
          : ""
        }

        <div class="file-actions">
          ${editable
            ? `<button data-tracker-action="save" data-subject="${subject}" style="background:#059669">Save & Lock</button>`
            : `<button data-tracker-action="edit" data-subject="${subject}" style="background:#2563eb">Edit</button>`
          }
        </div>

        <small>${done}/${count} completed</small>

      </div>
    `;
  }).join("");
}

function renderTaskGroup(subject, type, tasks, editable) {
  const title = type === "assignments"
    ? "Assignments"
    : "Practical Journals";

  return `
    <div style="margin-top:17px">

      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong style="font-size:12px">${title} (${tasks.length})</strong>

        ${editable ? `
          <div style="display:flex;gap:8px">
            <button data-tracker-action="remove"
              data-subject="${subject}" data-type="${type}"
              style="background:#7f1d1d;padding:6px 11px;border-radius:7px">−</button>

            <button data-tracker-action="add"
              data-subject="${subject}" data-type="${type}"
              style="background:#065f46;padding:6px 11px;border-radius:7px">+</button>
          </div>
        ` : ""}
      </div>

      ${tasks.length ? tasks.map((task, index) => `
        <label style="display:flex;align-items:center;gap:10px;margin-top:12px;font-size:12px;color:#cbd5e1">
          <input type="checkbox"
            data-task-check="true"
            data-subject="${subject}"
            data-type="${type}"
            data-index="${index}"
            ${task.done ? "checked" : ""}
            ${editable ? "" : "disabled"}
            style="width:17px;height:17px;accent-color:#3b82f6">
          ${title === "Assignments" ? "Assignment" : "Practical"} ${index + 1}
        </label>
      `).join("") : `
        <small style="display:block;color:#94a3b8;margin-top:10px">
          No ${title.toLowerCase()} added yet.
        </small>
      `}

    </div>
  `;
}

// ==========================================
// TRACKER BUTTON ACTIONS
// ==========================================

$("submissionSubjects").addEventListener("click", event => {
  const button = event.target.closest("[data-tracker-action]");
  if (!button) return;

  const action = button.dataset.trackerAction;
  const subject = button.dataset.subject;
  const type = button.dataset.type;

  
  const data = tracker[subject];

  if (!data) return;

  if (action === "edit") {
    data.editing = true;
  }

  if (action === "save") {
    data.editing = false;
    saveTracker();
  }

  if (action === "add") {
    data[type].push({ done: false });
  }

  if (action === "remove") {
    if (data[type].length > 0) {
      data[type].pop();
    }
  }

  renderSubmissionTracker();
});

$("submissionSubjects").addEventListener("change", event => {
  const checkbox = event.target.closest("[data-task-check]");
  if (!checkbox) return;

  const subject = checkbox.dataset.subject;
  const type = checkbox.dataset.type;
  const index = Number(checkbox.dataset.index);

  tracker[subject][type][index].done = checkbox.checked;

  saveTracker();
  renderSubmissionTracker();
});


// ==========================================
// SHARED PDF INBOX
// ==========================================

function readSharedInbox() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("StudyMaterialInbox", 1);

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("files")) {
        request.result.createObjectStore("files", {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => {
      const inboxDB = request.result;
      const transaction = inboxDB.transaction("files", "readonly");
      const getRequest = transaction.objectStore("files").getAll();

      getRequest.onsuccess = () => {
        resolve(getRequest.result);
        inboxDB.close();
      };

      getRequest.onerror = () => {
        reject(getRequest.error);
        inboxDB.close();
      };
    };

    request.onerror = () => reject(request.error);
  });
}

function clearSharedInbox() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("StudyMaterialInbox", 1);

    request.onsuccess = () => {
      const inboxDB = request.result;
      const transaction = inboxDB.transaction("files", "readwrite");

      transaction.objectStore("files").clear();

      transaction.oncomplete = () => {
        inboxDB.close();
        resolve();
      };

      transaction.onerror = () => {
        inboxDB.close();
        reject(transaction.error);
      };
    };

    request.onerror = () => reject(request.error);
  });
}

async function processSharedFiles() {
  const params = new URLSearchParams(location.search);

  if (params.get("shared") !== "1") return;

  history.replaceState({}, "", location.pathname);

  const sharedFiles = await readSharedInbox();

  if (!sharedFiles.length) return;

  const subjectList = Object.entries(SUBJECTS)
    .map(([key, name], index) => `${index + 1}. ${name} (${key})`)
    .join("\n");

  const choice = prompt(
    "Choose the subject for your shared PDF(s):\n\n" +
    subjectList +
    "\n\nEnter the subject number:"
  );

  const index = Number(choice) - 1;
  const subjects = Object.keys(SUBJECTS);

  if (!choice || !Number.isInteger(index) ||
      index < 0 || index >= subjects.length) {
    notify("Shared files are waiting. Try sharing again.");
    return;
  }

  const selectedSubject = subjects[index];

  try {
    for (const item of sharedFiles) {
      await saveFile({
        subject: selectedSubject,
        name: item.name,
        type: item.type || "application/pdf",
        size: item.file.size,
        uploadedAt: new Date().toISOString(),
        lastOpenedAt: null,
        blob: item.file
      });
    }

    await clearSharedInbox();
    await refreshFiles();

    renderRecentFiles();
    renderHomeSearch();

    notify(sharedFiles.length + " PDF(s) saved to " +
      SUBJECTS[selectedSubject]);

  } catch (error) {
    console.error("Shared file import failed:", error);
    notify("Could not import shared PDFs. Please try again.");
  }
}

// ==========================================
// APPLICATION INITIALIZATION
// ==========================================

async function initializeApp() {
  try {
    tracker = loadTracker();

    await openDatabase();
    await refreshFiles();

    await requestPersistentStorage();

    renderRecentFiles();
    renderHomeSearch();

    await processSharedFiles();

    console.log("Study Material App initialized!");
  } catch (error) {
    console.error("Application initialization failed:", error);
    notify("App initialization failed. Please reload.");
  }
}

initializeApp();

