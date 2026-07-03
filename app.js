/* ============================================================
   SUNRISE ERP — APP LOGIC
   Session + routing + all view renderers for admin/teacher/student.
   ============================================================ */

let SESSION = null; // { id, role, name, username, ... }
let CURRENT_VIEW = null;

const todayISO = () => new Date().toISOString().slice(0, 10);
const nowTime = () => {
  const d = new Date();
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initialsOf = (name) => (name || "?").split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase();

/* ---------------- toast ---------------- */
function toast(msg, type) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "toast show" + (type ? " " + type : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = "toast"; }, 2600);
}

/* ---------------- modal ---------------- */
function openModal(html) {
  document.getElementById("modalCard").innerHTML = html;
  document.getElementById("modalOverlay").hidden = false;
}
function closeModal() {
  document.getElementById("modalOverlay").hidden = true;
  document.getElementById("modalCard").innerHTML = "";
}
document.getElementById("modalOverlay").addEventListener("click", (e) => {
  if (e.target.id === "modalOverlay") closeModal();
});

/* ---------------- change password (shared by all roles) ---------------- */
function openChangePasswordModal() {
  openModal(`
    <div class="modal-head"><h3>Change password</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <form id="pwForm" class="form-grid" onsubmit="return submitChangePassword(event)">
      <label class="form-field" style="grid-column:1/-1;"><span>Current password</span><input type="password" id="pwOld" required /></label>
      <label class="form-field"><span>New password</span><input type="password" id="pwNew" minlength="4" required /></label>
      <label class="form-field"><span>Confirm new password</span><input type="password" id="pwConfirm" minlength="4" required /></label>
      <div class="form-actions" style="grid-column:1/-1;">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Update password</button>
      </div>
    </form>
  `);
}
function submitChangePassword(e) {
  e.preventDefault();
  const oldPw = document.getElementById("pwOld").value;
  const newPw = document.getElementById("pwNew").value;
  const confirmPw = document.getElementById("pwConfirm").value;
  const user = DB.getUserById(SESSION.id);
  if (user.password !== oldPw) { toast("Current password is incorrect", "error"); return false; }
  if (newPw !== confirmPw) { toast("New passwords do not match", "error"); return false; }
  DB.changePassword(SESSION.id, newPw);
  toast("Password updated", "success");
  closeModal();
  return false;
}

/* ---------------- login ---------------- */
document.getElementById("loginForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const role = document.getElementById("loginRole").value;
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;
  const errEl = document.getElementById("loginError");

  const user = DB.findUser(username, role);
  if (!user || user.password !== password) {
    errEl.textContent = "Invalid username or password for this role.";
    errEl.hidden = false;
    return;
  }
  errEl.hidden = true;
  SESSION = user;
  sessionStorage.setItem("sunrise_session_id", user.id);
  sessionStorage.setItem("sunrise_session_role", user.role);
  bootApp();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  SESSION = null;
  sessionStorage.removeItem("sunrise_session_id");
  sessionStorage.removeItem("sunrise_session_role");
  document.getElementById("appShell").hidden = true;
  document.getElementById("loginScreen").hidden = false;
  document.getElementById("loginForm").reset();
});

/* ---------------- nav config per role ---------------- */
const NAV_CONFIG = {
  admin: [
    { key: "dashboard", label: "Dashboard", icon: "◆" },
    { key: "users", label: "Users", icon: "☺" },
    { key: "classes", label: "Classes & Sections", icon: "▦" },
    { key: "subjects", label: "Subjects", icon: "✎" },
    { key: "attendance", label: "Attendance Records", icon: "☑" },
    { key: "studentPerf", label: "Student Performance", icon: "▲" },
    { key: "teacherPerf", label: "Teacher Performance", icon: "★" },
    { key: "settings", label: "School Settings", icon: "⚙" }
  ],
  teacher: [
    { key: "dashboard", label: "Dashboard", icon: "◆" },
    { key: "myAttendance", label: "My Attendance", icon: "⏱" },
    { key: "takeAttendance", label: "Take Attendance", icon: "☑" },
    { key: "subjects", label: "My Subjects", icon: "✎" },
    { key: "marks", label: "Enter Marks", icon: "▤" },
    { key: "students", label: "My Students", icon: "☺" }
  ],
  student: [
    { key: "dashboard", label: "Dashboard", icon: "◆" },
    { key: "myAttendance", label: "My Attendance", icon: "⏱" },
    { key: "myMarks", label: "My Marks", icon: "▤" },
    { key: "documents", label: "Marksheet & Certificate", icon: "⎘" }
  ]
};

function renderSidebarNav() {
  const nav = document.getElementById("sidebarNav");
  const items = NAV_CONFIG[SESSION.role];
  nav.innerHTML = items.map(it => `
    <button class="nav-item ${it.key === CURRENT_VIEW ? "active" : ""}" data-view="${it.key}">
      <span class="nav-icon">${it.icon}</span>${it.label}
    </button>
  `).join("") + `<button class="nav-item" onclick="openChangePasswordModal()"><span class="nav-icon">⚿</span>Change password</button>`;

  nav.querySelectorAll(".nav-item[data-view]").forEach(btn => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.view));
  });
}

function navigateTo(viewKey) {
  CURRENT_VIEW = viewKey;
  renderSidebarNav();
  RENDERERS[SESSION.role][viewKey]();
}

/* ---------------- boot ---------------- */
function bootApp() {
  document.getElementById("loginScreen").hidden = true;
  document.getElementById("appShell").hidden = false;
  document.getElementById("userInitials").textContent = initialsOf(SESSION.name);
  document.getElementById("userName").textContent = SESSION.name;
  document.getElementById("userRole").textContent = SESSION.role;
  document.getElementById("sidebarSchoolName").textContent = DB.get().meta.schoolName;
  CURRENT_VIEW = "dashboard";
  renderSidebarNav();
  RENDERERS[SESSION.role].dashboard();
}

function setViewHeader(title, subtitle) {
  document.getElementById("viewTitle").textContent = title;
  document.getElementById("viewSubtitle").textContent = subtitle || "";
}
function viewRoot() { return document.getElementById("viewRoot"); }

/* ---------------- try restore session on load ---------------- */
window.addEventListener("DOMContentLoaded", () => {
  const id = sessionStorage.getItem("sunrise_session_id");
  if (id) {
    const u = DB.getUserById(id);
    if (u) { SESSION = u; bootApp(); }
  }
});

/* RENDERERS is populated by app.admin.js / app.teacher.js / app.student.js below (same file, split into sections) */
const RENDERERS = { admin: {}, teacher: {}, student: {} };

/* ============================================================
   ADMIN VIEWS
   ============================================================ */

RENDERERS.admin.dashboard = function () {
  setViewHeader("Admin Dashboard", "Overview of school-wide activity");
  const db = DB.get();
  const teacherCount = db.users.filter(u => u.role === "teacher").length;
  const studentCount = db.users.filter(u => u.role === "student").length;
  const classCount = db.classes.length;
  const today = todayISO();
  const presentToday = db.studentAttendance.filter(a => a.date === today && a.status === "P").length;
  const totalMarkedToday = db.studentAttendance.filter(a => a.date === today).length;
  const teachersInToday = db.teacherAttendance.filter(a => a.date === today && a.entryTime).length;

  viewRoot().innerHTML = `
    <div class="grid grid-4">
      <div class="stat-card"><span class="stat-label">Teachers</span><span class="stat-value">${teacherCount}</span><span class="stat-note">on staff</span></div>
      <div class="stat-card"><span class="stat-label">Students</span><span class="stat-value">${studentCount}</span><span class="stat-note">enrolled</span></div>
      <div class="stat-card"><span class="stat-label">Classes</span><span class="stat-value">${classCount}</span><span class="stat-note">Class 1 - 10</span></div>
      <div class="stat-card"><span class="stat-label">Teachers clocked in today</span><span class="stat-value">${teachersInToday}/${teacherCount}</span><span class="stat-note">${today}</span></div>
    </div>
    <div class="panel" style="margin-top:20px;">
      <div class="panel-head"><h3>Today's attendance marking</h3></div>
      ${totalMarkedToday === 0
        ? `<div class="empty-state"><div class="empty-icon">check</div>No class attendance has been marked yet today.</div>`
        : `<p>${presentToday} of ${totalMarkedToday} marked records show students present today (${Math.round(presentToday / totalMarkedToday * 100)}%).</p>`}
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Quick actions</h3></div>
      <div class="panel-toolbar">
        <button class="btn btn-primary" onclick="navigateTo('users')">Add a user</button>
        <button class="btn btn-ghost" onclick="navigateTo('classes')">Configure sections</button>
        <button class="btn btn-ghost" onclick="navigateTo('studentPerf')">View performance</button>
      </div>
    </div>
  `;
};

RENDERERS.admin.users = function () {
  setViewHeader("Users", "Admin controls every account on the platform");
  const db = DB.get();
  const rows = (role) => db.users.filter(u => u.role === role);

  function userRow(u) {
    const extra = u.role === "student" ? `${classLabel(u.classId, u.section)} - Roll ${esc(u.rollNo || "-")}`
      : u.role === "teacher" ? `${(u.subjectIds || []).length} subject(s) assigned` : "Full system access";
    return `
      <tr>
        <td><strong>${esc(u.name)}</strong></td>
        <td><code>${esc(u.username)}</code></td>
        <td>${extra}</td>
        <td style="text-align:right;">
          ${u.role !== "admin" ? `<button class="btn btn-sm btn-ghost" onclick="editUserModal('${u.id}')">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="deleteUserConfirm('${u.id}')">Delete</button>` : `<span class="badge badge-muted">You</span>`}
        </td>
      </tr>`;
  }

  viewRoot().innerHTML = `
    <div class="panel">
      <div class="panel-head">
        <h3>Teachers (${rows("teacher").length})</h3>
        <div class="panel-toolbar"><button class="btn btn-accent btn-sm" onclick="addUserModal('teacher')">+ Add teacher</button></div>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Details</th><th></th></tr></thead>
      <tbody>${rows("teacher").map(userRow).join("") || `<tr><td colspan="4"><div class="empty-state">No teachers yet.</div></td></tr>`}</tbody></table></div>
    </div>
    <div class="panel">
      <div class="panel-head">
        <h3>Students (${rows("student").length})</h3>
        <div class="panel-toolbar"><button class="btn btn-accent btn-sm" onclick="addUserModal('student')">+ Add student</button></div>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Details</th><th></th></tr></thead>
      <tbody>${rows("student").map(userRow).join("") || `<tr><td colspan="4"><div class="empty-state">No students yet.</div></td></tr>`}</tbody></table></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Admins (${rows("admin").length})</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Details</th><th></th></tr></thead>
      <tbody>${rows("admin").map(userRow).join("")}</tbody></table></div>
    </div>
  `;
};

function classLabel(classId, section) {
  const c = DB.getClass(classId);
  if (!c) return "-";
  return c.name + (section ? " - Section " + section : "");
}

function classOptionsHTML(selectedId) {
  return DB.listClasses().map(c => `<option value="${c.id}" ${c.id === selectedId ? "selected" : ""}>${esc(c.name)}</option>`).join("");
}
function sectionOptionsHTML(classId, selectedSection) {
  const c = DB.getClass(classId);
  if (!c) return "";
  return c.sections.map(s => `<option value="${esc(s)}" ${s === selectedSection ? "selected" : ""}>${s ? "Section " + s : "No section"}</option>`).join("");
}

function addUserModal(role) {
  const isStudent = role === "student";
  openModal(`
    <div class="modal-head"><h3>Add ${role}</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <form id="userForm" class="form-grid" onsubmit="return submitAddUser(event, '${role}')">
      <label class="form-field" style="grid-column:1/-1;"><span>Full name</span><input id="uName" required /></label>
      <label class="form-field"><span>Username</span><input id="uUsername" required /></label>
      <label class="form-field"><span>Temporary password</span><input id="uPassword" value="pass123" required /></label>
      ${isStudent ? `
        <label class="form-field"><span>Class</span><select id="uClass" onchange="refreshSectionOptions()">${classOptionsHTML()}</select></label>
        <label class="form-field"><span>Section</span><select id="uSection">${sectionOptionsHTML(DB.listClasses()[0].id)}</select></label>
        <label class="form-field"><span>Roll number</span><input id="uRoll" placeholder="e.g. 9A-02" /></label>
      ` : ""}
      <div class="form-actions" style="grid-column:1/-1;">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Create account</button>
      </div>
    </form>
  `);
}
function refreshSectionOptions() {
  const classId = document.getElementById("uClass").value;
  document.getElementById("uSection").innerHTML = sectionOptionsHTML(classId);
}
function submitAddUser(e, role) {
  e.preventDefault();
  const username = document.getElementById("uUsername").value.trim();
  if (DB.usernameTaken(username)) { toast("That username is already taken", "error"); return false; }
  const user = {
    role, name: document.getElementById("uName").value.trim(),
    username, password: document.getElementById("uPassword").value
  };
  if (role === "student") {
    user.classId = document.getElementById("uClass").value;
    user.section = document.getElementById("uSection").value;
    user.rollNo = document.getElementById("uRoll").value.trim();
  }
  if (role === "teacher") { user.subjectIds = []; }
  DB.addUser(user);
  toast(role[0].toUpperCase() + role.slice(1) + " account created", "success");
  closeModal();
  navigateTo("users");
  return false;
}

function editUserModal(userId) {
  const u = DB.getUserById(userId);
  const isStudent = u.role === "student";
  openModal(`
    <div class="modal-head"><h3>Edit ${u.role}</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <form class="form-grid" onsubmit="return submitEditUser(event, '${userId}')">
      <label class="form-field" style="grid-column:1/-1;"><span>Full name</span><input id="eName" value="${esc(u.name)}" required /></label>
      <label class="form-field"><span>Username</span><input id="eUsername" value="${esc(u.username)}" required /></label>
      <label class="form-field"><span>Reset password (optional)</span><input id="ePassword" placeholder="Leave blank to keep current" /></label>
      ${isStudent ? `
        <label class="form-field"><span>Class</span><select id="eClass" onchange="refreshEditSectionOptions()">${classOptionsHTML(u.classId)}</select></label>
        <label class="form-field"><span>Section</span><select id="eSection">${sectionOptionsHTML(u.classId, u.section)}</select></label>
        <label class="form-field"><span>Roll number</span><input id="eRoll" value="${esc(u.rollNo || "")}" /></label>
      ` : ""}
      <div class="form-actions" style="grid-column:1/-1;">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save changes</button>
      </div>
    </form>
  `);
}
function refreshEditSectionOptions() {
  const classId = document.getElementById("eClass").value;
  document.getElementById("eSection").innerHTML = sectionOptionsHTML(classId);
}
function submitEditUser(e, userId) {
  e.preventDefault();
  const u = DB.getUserById(userId);
  const username = document.getElementById("eUsername").value.trim();
  if (DB.usernameTaken(username, userId)) { toast("That username is already taken", "error"); return false; }
  const patch = { name: document.getElementById("eName").value.trim(), username };
  const pw = document.getElementById("ePassword").value;
  if (pw) patch.password = pw;
  if (u.role === "student") {
    patch.classId = document.getElementById("eClass").value;
    patch.section = document.getElementById("eSection").value;
    patch.rollNo = document.getElementById("eRoll").value.trim();
  }
  DB.updateUser(userId, patch);
  toast("Changes saved", "success");
  closeModal();
  navigateTo("users");
  return false;
}
function deleteUserConfirm(userId) {
  const u = DB.getUserById(userId);
  openModal(`
    <div class="modal-head"><h3>Delete account</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <p>This will permanently remove <strong>${esc(u.name)}</strong>'s account. This can't be undone.</p>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="DB.deleteUser('${userId}'); toast('Account removed','success'); closeModal(); navigateTo('users');">Delete permanently</button>
    </div>
  `);
}

/* ---------- Classes & Sections ---------- */
RENDERERS.admin.classes = function () {
  setViewHeader("Classes & Sections", "Turn sections on or off for each class, and name them");
  const classes = DB.listClasses();
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="table-wrap"><table>
        <thead><tr><th>Class</th><th>Sections enabled</th><th>Section names</th><th></th></tr></thead>
        <tbody>
          ${classes.map(c => `
            <tr>
              <td><strong>${esc(c.name)}</strong></td>
              <td>${c.hasSections ? `<span class="badge badge-success">Yes</span>` : `<span class="badge badge-muted">No</span>`}</td>
              <td>${c.hasSections ? c.sections.map(s => `<span class="badge badge-warn">${esc(s)}</span>`).join(" ") : "<span class='chip-meta'>Single class, no sections</span>"}</td>
              <td style="text-align:right;"><button class="btn btn-sm btn-ghost" onclick="editClassModal('${c.id}')">Edit</button></td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
    </div>
  `;
};
function editClassModal(classId) {
  const c = DB.getClass(classId);
  openModal(`
    <div class="modal-head"><h3>${esc(c.name)}</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <form onsubmit="return submitEditClass(event,'${classId}')">
      <label class="check-row" style="margin-bottom:14px;">
        <input type="checkbox" id="cHasSections" ${c.hasSections ? "checked" : ""} onchange="document.getElementById('cSectionsWrap').style.display=this.checked?'block':'none'" />
        This class is divided into sections
      </label>
      <div id="cSectionsWrap" style="display:${c.hasSections ? "block" : "none"};">
        <label class="form-field"><span>Section names (comma separated)</span>
          <input id="cSections" value="${esc(c.sections.filter(Boolean).join(", ") || "A, B")}" />
        </label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  `);
}
function submitEditClass(e, classId) {
  e.preventDefault();
  const hasSections = document.getElementById("cHasSections").checked;
  const sections = hasSections
    ? document.getElementById("cSections").value.split(",").map(s => s.trim()).filter(Boolean)
    : [];
  DB.setClassSections(classId, hasSections, sections);
  toast("Class updated", "success");
  closeModal();
  navigateTo("classes");
  return false;
}

/* ---------- Subjects (admin can also assign teacher to subject) ---------- */
RENDERERS.admin.subjects = function () {
  setViewHeader("Subjects", "See every subject across the school and who teaches it");
  const classes = DB.listClasses();
  const db = DB.get();
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="panel-head"><h3>Filter</h3></div>
      <div class="pill-select" id="classFilterPills">
        ${classes.map((c, i) => `<button class="pill ${i === 0 ? "active" : ""}" data-class="${c.id}">${esc(c.name)}</button>`).join("")}
      </div>
    </div>
    <div class="panel" id="subjectsPanel"></div>
  `;
  document.querySelectorAll("#classFilterPills .pill").forEach(p => {
    p.addEventListener("click", () => {
      document.querySelectorAll("#classFilterPills .pill").forEach(x => x.classList.remove("active"));
      p.classList.add("active");
      renderSubjectsForClass(p.dataset.class);
    });
  });
  renderSubjectsForClass(classes[0].id);

  function renderSubjectsForClass(classId) {
    const c = DB.getClass(classId);
    const rowsHtml = c.sections.map(section => {
      const subs = DB.listSubjects({ classId, section });
      return `
        <div style="margin-bottom:14px;">
          <p style="font-weight:700; margin-bottom:8px;">${c.hasSections ? "Section " + section : "All students"}</p>
          ${subs.length ? subs.map(s => {
            const t = DB.getUserById(s.teacherId);
            return `<div class="subject-chip"><span><strong>${esc(s.name)}</strong> <span class="chip-meta">taught by ${t ? esc(t.name) : "Unassigned"}</span></span>
              <button class="btn btn-sm btn-ghost" onclick="reassignSubjectTeacher('${s.id}')">Reassign teacher</button></div>`;
          }).join("") : `<p class="chip-meta">No subjects added for this section yet.</p>`}
        </div>`;
    }).join("");
    document.getElementById("subjectsPanel").innerHTML = `<div class="panel-head"><h3>${esc(c.name)}</h3></div>${rowsHtml}`;
  }
};
function reassignSubjectTeacher(subjectId) {
  const s = DB.getSubject(subjectId);
  const teachers = DB.listUsers("teacher");
  openModal(`
    <div class="modal-head"><h3>Reassign teacher</h3><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <form onsubmit="return submitReassignTeacher(event,'${subjectId}')">
      <label class="form-field"><span>Teacher for ${esc(s.name)}</span>
        <select id="reTeacher">${teachers.map(t => `<option value="${t.id}" ${t.id === s.teacherId ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
      </label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  `);
}
function submitReassignTeacher(e, subjectId) {
  e.preventDefault();
  const teacherId = document.getElementById("reTeacher").value;
  DB.updateSubject(subjectId, { teacherId });
  const t = DB.getUserById(teacherId);
  t.subjectIds = [...new Set([...(t.subjectIds || []), subjectId])];
  DB.updateUser(t.id, { subjectIds: t.subjectIds });
  toast("Teacher reassigned", "success");
  closeModal();
  navigateTo("subjects");
  return false;
}

/* ---------- Attendance records (view only, admin oversight) ---------- */
RENDERERS.admin.attendance = function () {
  setViewHeader("Attendance Records", "Student attendance across the school, and teacher clock-in history");
  const db = DB.get();
  const recentStudent = [...db.studentAttendance].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40);
  const recentTeacher = DB.listAllTeacherAttendance().slice(0, 40);

  viewRoot().innerHTML = `
    <div class="tabs">
      <button class="tab-btn active" data-tab="stu">Student attendance</button>
      <button class="tab-btn" data-tab="tea">Teacher clock-in / out</button>
    </div>
    <div id="tabStu" class="panel">
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Class</th><th>Student</th><th>Status</th><th>Marked by</th></tr></thead>
      <tbody>${recentStudent.map(a => {
        const stu = DB.getUserById(a.studentId); const t = DB.getUserById(a.markedBy);
        return `<tr><td>${a.date}</td><td>${classLabel(a.classId, a.section)}</td><td>${stu ? esc(stu.name) : "-"}</td>
          <td>${statusBadge(a.status)}</td><td>${t ? esc(t.name) : "-"}</td></tr>`;
      }).join("") || `<tr><td colspan="5"><div class="empty-state">No attendance recorded yet.</div></td></tr>`}</tbody></table></div>
    </div>
    <div id="tabTea" class="panel" hidden>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Teacher</th><th>Entry time</th><th>Exit time</th><th>Status</th></tr></thead>
      <tbody>${recentTeacher.map(a => {
        const t = DB.getUserById(a.teacherId);
        return `<tr><td>${a.date}</td><td>${t ? esc(t.name) : "-"}</td><td>${a.entryTime || "-"}</td><td>${a.exitTime || "-"}</td>
          <td>${a.entryTime && a.exitTime ? `<span class="badge badge-success">Complete</span>` : `<span class="badge badge-warn">In progress</span>`}</td></tr>`;
      }).join("") || `<tr><td colspan="5"><div class="empty-state">No teacher clock-ins recorded yet.</div></td></tr>`}</tbody></table></div>
    </div>
  `;
  document.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    document.getElementById("tabStu").hidden = b.dataset.tab !== "stu";
    document.getElementById("tabTea").hidden = b.dataset.tab !== "tea";
  }));
};
function statusBadge(status) {
  if (status === "P") return `<span class="badge badge-success">Present</span>`;
  if (status === "A") return `<span class="badge badge-danger">Absent</span>`;
  return `<span class="badge badge-warn">Leave</span>`;
}

/* ---------- Student performance (admin) ---------- */
RENDERERS.admin.studentPerf = function () {
  setViewHeader("Student Performance", "Marks and attendance trends across every student");
  const students = DB.listUsers("student");
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="table-wrap"><table>
        <thead><tr><th>Student</th><th>Class</th><th>Avg. marks %</th><th>Attendance %</th><th>Exams recorded</th></tr></thead>
        <tbody>
          ${students.map(s => {
            const perf = DB.studentPerformanceSummary(s.id);
            const att = DB.studentAttendancePct(s.id);
            return `<tr>
              <td><strong>${esc(s.name)}</strong></td>
              <td>${classLabel(s.classId, s.section)}</td>
              <td>${perf.avgPct !== null ? perf.avgPct + "%" : "<span class='chip-meta'>No marks yet</span>"}</td>
              <td>${att !== null ? att + "%" : "<span class='chip-meta'>No records</span>"}</td>
              <td>${perf.count}</td>
            </tr>`;
          }).join("") || `<tr><td colspan="5"><div class="empty-state">No students enrolled yet.</div></td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
};

/* ---------- Teacher performance (admin) ---------- */
RENDERERS.admin.teacherPerf = function () {
  setViewHeader("Teacher Performance", "Attendance discipline and marks-entry activity per teacher");
  const teachers = DB.listUsers("teacher");
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="table-wrap"><table>
        <thead><tr><th>Teacher</th><th>Days logged</th><th>Complete clock-in/out %</th><th>Marks entries submitted</th><th>Subjects handled</th></tr></thead>
        <tbody>
          ${teachers.map(t => {
            const hist = DB.getTeacherAttendanceHistory(t.id);
            const pct = DB.teacherAttendancePct(t.id);
            const marksCount = DB.teacherMarksComplianceCount(t.id);
            return `<tr>
              <td><strong>${esc(t.name)}</strong></td>
              <td>${hist.length}</td>
              <td>${pct !== null ? pct + "%" : "<span class='chip-meta'>No records</span>"}</td>
              <td>${marksCount}</td>
              <td>${(t.subjectIds || []).length}</td>
            </tr>`;
          }).join("") || `<tr><td colspan="5"><div class="empty-state">No teachers yet.</div></td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
};

/* ---------- Settings ---------- */
RENDERERS.admin.settings = function () {
  setViewHeader("School Settings", "Basic school-wide information shown on documents");
  const db = DB.get();
  viewRoot().innerHTML = `
    <div class="panel" style="max-width:480px;">
      <form onsubmit="return submitSchoolSettings(event)">
        <label class="form-field" style="margin-bottom:14px;"><span>School name</span><input id="setSchoolName" value="${esc(db.meta.schoolName)}" required /></label>
        <label class="form-field" style="margin-bottom:14px;"><span>Academic session</span><input id="setSession" value="${esc(db.meta.session)}" required /></label>
        <div class="form-actions"><button type="submit" class="btn btn-primary">Save settings</button></div>
      </form>
    </div>
    <div class="panel" style="max-width:480px;">
      <div class="panel-head"><h3>Danger zone</h3></div>
      <p class="chip-meta" style="margin-bottom:12px;">Wipe all users, classes, marks and attendance and restore the original demo data.</p>
      <button class="btn btn-danger" onclick="if(confirm('This resets everything. Continue?')){DB.resetAll(); toast('Data reset','success'); navigateTo('settings');}">Reset all data</button>
    </div>
  `;
};
function submitSchoolSettings(e) {
  e.preventDefault();
  const db = DB.get();
  db.meta.schoolName = document.getElementById("setSchoolName").value.trim();
  db.meta.session = document.getElementById("setSession").value.trim();
  DB.save(db);
  document.getElementById("sidebarSchoolName").textContent = db.meta.schoolName;
  toast("Settings saved", "success");
  return false;
}

/* ============================================================
   TEACHER VIEWS
   ============================================================ */

RENDERERS.teacher.dashboard = function () {
  setViewHeader("Teacher Dashboard", "Welcome back, " + SESSION.name);
  const t = SESSION;
  const today = todayISO();
  const todayRec = DB.getTeacherAttendanceToday(t.id, today);
  const mySubjects = DB.listSubjects({ teacherId: t.id });
  const classTeacherOf = t.classTeacherOf ? classLabel(t.classTeacherOf.classId, t.classTeacherOf.section) : "Not a class teacher";

  viewRoot().innerHTML = `
    <div class="grid grid-3">
      <div class="stat-card">
        <span class="stat-label">Today's status</span>
        <span class="stat-value" style="font-size:18px;">${todayRec?.entryTime ? "In at " + todayRec.entryTime : "Not clocked in"}</span>
        <span class="stat-note">${todayRec?.exitTime ? "Out at " + todayRec.exitTime : ""}</span>
      </div>
      <div class="stat-card"><span class="stat-label">Subjects taught</span><span class="stat-value">${mySubjects.length}</span></div>
      <div class="stat-card"><span class="stat-label">Class teacher of</span><span class="stat-value" style="font-size:16px;">${classTeacherOf}</span></div>
    </div>
    <div class="panel" style="margin-top:20px;">
      <div class="panel-head"><h3>Quick actions</h3></div>
      <div class="panel-toolbar">
        <button class="btn btn-primary" onclick="navigateTo('myAttendance')">Clock in / out</button>
        <button class="btn btn-ghost" onclick="navigateTo('takeAttendance')">Take class attendance</button>
        <button class="btn btn-ghost" onclick="navigateTo('marks')">Enter marks</button>
      </div>
    </div>
  `;
};

/* ---------- My Attendance (clock in/out) ---------- */
RENDERERS.teacher.myAttendance = function () {
  setViewHeader("My Attendance", "Log your entry and exit time for the day");
  const today = todayISO();
  const rec = DB.getTeacherAttendanceToday(SESSION.id, today);
  const history = DB.getTeacherAttendanceHistory(SESSION.id);

  viewRoot().innerHTML = `
    <div class="panel" style="max-width:480px;">
      <div class="panel-head"><h3>Today - ${today}</h3></div>
      <div class="grid grid-2">
        <div>
          <p class="stat-label" style="margin-bottom:8px;">Entry time</p>
          <p class="stat-value" style="font-size:22px;">${rec?.entryTime || "--:--"}</p>
          <button class="btn btn-primary btn-sm" style="margin-top:10px;" ${rec?.entryTime ? "disabled" : ""} onclick="doClockIn()">Clock in now</button>
        </div>
        <div>
          <p class="stat-label" style="margin-bottom:8px;">Exit time</p>
          <p class="stat-value" style="font-size:22px;">${rec?.exitTime || "--:--"}</p>
          <button class="btn btn-accent btn-sm" style="margin-top:10px;" ${!rec?.entryTime || rec?.exitTime ? "disabled" : ""} onclick="doClockOut()">Clock out now</button>
        </div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>My attendance history</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Entry</th><th>Exit</th><th>Status</th></tr></thead>
      <tbody>${history.map(h => `<tr><td>${h.date}</td><td>${h.entryTime || "-"}</td><td>${h.exitTime || "-"}</td>
        <td>${h.entryTime && h.exitTime ? `<span class="badge badge-success">Complete</span>` : `<span class="badge badge-warn">In progress</span>`}</td></tr>`).join("")
        || `<tr><td colspan="4"><div class="empty-state">No history yet.</div></td></tr>`}</tbody></table></div>
    </div>
  `;
};
function doClockIn() {
  DB.clockIn(SESSION.id, todayISO(), nowTime());
  toast("Clocked in at " + nowTime(), "success");
  navigateTo("myAttendance");
}
function doClockOut() {
  DB.clockOut(SESSION.id, todayISO(), nowTime());
  toast("Clocked out at " + nowTime(), "success");
  navigateTo("myAttendance");
}

/* ---------- Take class attendance ---------- */
RENDERERS.teacher.takeAttendance = function () {
  setViewHeader("Take Attendance", "Mark today's attendance for any class you teach");
  const classes = DB.listClasses();
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="form-grid">
        <label class="form-field"><span>Class</span><select id="taClass" onchange="refreshTASections()">${classOptionsHTML()}</select></label>
        <label class="form-field"><span>Section</span><select id="taSection">${sectionOptionsHTML(classes[0].id)}</select></label>
        <label class="form-field"><span>Date</span><input type="date" id="taDate" value="${todayISO()}" max="${todayISO()}" /></label>
      </div>
      <div class="form-actions" style="justify-content:flex-start;"><button class="btn btn-primary" onclick="loadAttendanceSheet()">Load class list</button></div>
    </div>
    <div id="attendanceSheetPanel"></div>
  `;
};
function refreshTASections() {
  const classId = document.getElementById("taClass").value;
  document.getElementById("taSection").innerHTML = sectionOptionsHTML(classId);
}
function loadAttendanceSheet() {
  const classId = document.getElementById("taClass").value;
  const section = document.getElementById("taSection").value;
  const date = document.getElementById("taDate").value;
  const students = DB.listStudentsOf(classId, section);
  const existing = DB.getStudentAttendanceForDate(classId, section, date);
  const statusOf = (studentId) => existing.find(e => e.studentId === studentId)?.status || "P";

  const panel = document.getElementById("attendanceSheetPanel");
  if (!students.length) {
    panel.innerHTML = `<div class="panel"><div class="empty-state">No students found in ${classLabel(classId, section)}. Add students under Admin &gt; Users.</div></div>`;
    return;
  }
  panel.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h3>${classLabel(classId, section)} - ${date}</h3>
        <div class="panel-toolbar"><button class="btn btn-sm btn-ghost" onclick="markAll('P')">All present</button><button class="btn btn-sm btn-ghost" onclick="markAll('A')">All absent</button></div>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Roll</th><th>Student</th><th>Attendance</th></tr></thead>
      <tbody>
        ${students.map(s => `
          <tr data-student="${s.id}">
            <td>${esc(s.rollNo || "-")}</td>
            <td>${esc(s.name)}</td>
            <td><div class="att-grid">
              <button type="button" class="att-btn p ${statusOf(s.id) === "P" ? "active" : ""}" data-val="P" onclick="setAttBtn(this,'${s.id}')">P</button>
              <button type="button" class="att-btn a ${statusOf(s.id) === "A" ? "active" : ""}" data-val="A" onclick="setAttBtn(this,'${s.id}')">A</button>
              <button type="button" class="att-btn l ${statusOf(s.id) === "L" ? "active" : ""}" data-val="L" onclick="setAttBtn(this,'${s.id}')">L</button>
            </div></td>
          </tr>`).join("")}
      </tbody></table></div>
      <div class="form-actions"><button class="btn btn-primary" onclick="saveAttendanceSheet('${classId}','${section}','${date}')">Save attendance</button></div>
    </div>
  `;
}
function setAttBtn(btn, studentId) {
  const row = btn.closest("tr");
  row.querySelectorAll(".att-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}
function markAll(status) {
  document.querySelectorAll("#attendanceSheetPanel tbody tr").forEach(row => {
    row.querySelectorAll(".att-btn").forEach(b => b.classList.toggle("active", b.dataset.val === status));
  });
}
function saveAttendanceSheet(classId, section, date) {
  const records = [];
  document.querySelectorAll("#attendanceSheetPanel tbody tr").forEach(row => {
    const studentId = row.dataset.student;
    const activeBtn = row.querySelector(".att-btn.active");
    records.push({ classId, section, date, studentId, status: activeBtn ? activeBtn.dataset.val : "P", markedBy: SESSION.id });
  });
  DB.saveStudentAttendanceBatch(records);
  toast("Attendance saved for " + records.length + " students", "success");
}

/* ---------- My Subjects (teacher can add subjects for their class) ---------- */
RENDERERS.teacher.subjects = function () {
  setViewHeader("My Subjects", "Add and manage the subjects you teach");
  const classes = DB.listClasses();
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="panel-head"><h3>Add a subject</h3></div>
      <form class="form-grid" onsubmit="return submitAddSubject(event)">
        <label class="form-field"><span>Class</span><select id="sjClass" onchange="refreshSJSections()">${classOptionsHTML()}</select></label>
        <label class="form-field"><span>Section</span><select id="sjSection">${sectionOptionsHTML(classes[0].id)}</select></label>
        <label class="form-field" style="grid-column:1/-1;"><span>Subject name</span><input id="sjName" placeholder="e.g. Mathematics" required /></label>
        <div class="form-actions" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary">Add subject</button></div>
      </form>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Subjects I teach</h3></div>
      <div id="mySubjectsList"></div>
    </div>
  `;
  renderMySubjects();
};
function refreshSJSections() {
  document.getElementById("sjSection").innerHTML = sectionOptionsHTML(document.getElementById("sjClass").value);
}
function submitAddSubject(e) {
  e.preventDefault();
  const classId = document.getElementById("sjClass").value;
  const section = document.getElementById("sjSection").value;
  const name = document.getElementById("sjName").value.trim();
  const subject = DB.addSubject({ classId, section, name, teacherId: SESSION.id });
  const me = DB.getUserById(SESSION.id);
  me.subjectIds = [...(me.subjectIds || []), subject.id];
  DB.updateUser(SESSION.id, { subjectIds: me.subjectIds });
  SESSION = DB.getUserById(SESSION.id);
  toast("Subject added", "success");
  document.getElementById("sjName").value = "";
  renderMySubjects();
  return false;
}
function renderMySubjects() {
  const subjects = DB.listSubjects({ teacherId: SESSION.id });
  document.getElementById("mySubjectsList").innerHTML = subjects.length
    ? subjects.map(s => `<div class="subject-chip"><span><strong>${esc(s.name)}</strong> <span class="chip-meta">${classLabel(s.classId, s.section)}</span></span>
        <button class="btn btn-sm btn-danger" onclick="removeMySubject('${s.id}')">Remove</button></div>`).join("")
    : `<div class="empty-state">You haven't added any subjects yet.</div>`;
}
function removeMySubject(subjectId) {
  DB.deleteSubject(subjectId);
  const me = DB.getUserById(SESSION.id);
  me.subjectIds = (me.subjectIds || []).filter(id => id !== subjectId);
  DB.updateUser(SESSION.id, { subjectIds: me.subjectIds });
  SESSION = DB.getUserById(SESSION.id);
  toast("Subject removed", "success");
  renderMySubjects();
}

/* ---------- Enter marks ---------- */
RENDERERS.teacher.marks = function () {
  setViewHeader("Enter Marks", "Record exam marks for the students in your subjects");
  const subjects = DB.listSubjects({ teacherId: SESSION.id });
  if (!subjects.length) {
    viewRoot().innerHTML = `<div class="panel"><div class="empty-state">Add a subject first under "My Subjects" before entering marks.</div></div>`;
    return;
  }
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="form-grid">
        <label class="form-field"><span>Subject</span><select id="mkSubject">${subjects.map(s => `<option value="${s.id}">${esc(s.name)} (${classLabel(s.classId, s.section)})</option>`).join("")}</select></label>
        <label class="form-field"><span>Exam</span><select id="mkExam">
          <option>Unit Test 1</option><option>Unit Test 2</option><option>Half Yearly</option><option>Annual Exam</option>
        </select></label>
        <label class="form-field"><span>Maximum marks</span><input type="number" id="mkMax" value="100" min="1" /></label>
      </div>
      <div class="form-actions" style="justify-content:flex-start;"><button class="btn btn-primary" onclick="loadMarksSheet()">Load student list</button></div>
    </div>
    <div id="marksSheetPanel"></div>
  `;
};
function loadMarksSheet() {
  const subjectId = document.getElementById("mkSubject").value;
  const examType = document.getElementById("mkExam").value;
  const maxMarks = Number(document.getElementById("mkMax").value) || 100;
  const subject = DB.getSubject(subjectId);
  const students = DB.listStudentsOf(subject.classId, subject.section);
  const existing = DB.getMarksForSubjectExam(subjectId, examType);
  const scoreOf = (studentId) => existing.find(e => e.studentId === studentId)?.marksObtained ?? "";

  const panel = document.getElementById("marksSheetPanel");
  if (!students.length) {
    panel.innerHTML = `<div class="panel"><div class="empty-state">No students found for this subject's class.</div></div>`;
    return;
  }
  panel.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h3>${esc(subject.name)} - ${examType} (out of ${maxMarks})</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Roll</th><th>Student</th><th>Marks obtained</th></tr></thead>
      <tbody>${students.map(s => `
        <tr data-student="${s.id}">
          <td>${esc(s.rollNo || "-")}</td><td>${esc(s.name)}</td>
          <td><input type="number" min="0" max="${maxMarks}" style="width:90px; padding:6px 8px; border:1px solid var(--line); border-radius:6px;" value="${scoreOf(s.id)}" class="mk-input" /></td>
        </tr>`).join("")}</tbody></table></div>
      <div class="form-actions"><button class="btn btn-primary" onclick="saveMarksSheet('${subjectId}','${examType}',${maxMarks})">Save marks</button></div>
    </div>
  `;
}
function saveMarksSheet(subjectId, examType, maxMarks) {
  const records = [];
  document.querySelectorAll("#marksSheetPanel tbody tr").forEach(row => {
    const studentId = row.dataset.student;
    const val = row.querySelector(".mk-input").value;
    if (val === "") return;
    records.push({ studentId, subjectId, examType, marksObtained: Number(val), maxMarks, enteredBy: SESSION.id });
  });
  if (!records.length) { toast("Enter at least one score", "error"); return; }
  DB.saveMarksBatch(records);
  toast("Marks saved for " + records.length + " students", "success");
}

/* ---------- My students (roster, teacher's own classes) ---------- */
RENDERERS.teacher.students = function () {
  setViewHeader("My Students", "Everyone enrolled in the classes and sections you teach");
  const subjects = DB.listSubjects({ teacherId: SESSION.id });
  const classSections = [...new Map(subjects.map(s => [s.classId + "|" + s.section, s])).values()];
  if (!classSections.length) {
    viewRoot().innerHTML = `<div class="panel"><div class="empty-state">You have no assigned classes yet. Add a subject to link students.</div></div>`;
    return;
  }
  viewRoot().innerHTML = classSections.map(cs => {
    const students = DB.listStudentsOf(cs.classId, cs.section);
    return `
      <div class="panel">
        <div class="panel-head"><h3>${classLabel(cs.classId, cs.section)}</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Roll</th><th>Name</th><th>Attendance %</th><th>Avg marks %</th></tr></thead>
        <tbody>${students.map(s => {
          const att = DB.studentAttendancePct(s.id); const perf = DB.studentPerformanceSummary(s.id);
          return `<tr><td>${esc(s.rollNo || "-")}</td><td>${esc(s.name)}</td>
            <td>${att !== null ? att + "%" : "-"}</td><td>${perf.avgPct !== null ? perf.avgPct + "%" : "-"}</td></tr>`;
        }).join("") || `<tr><td colspan="4"><div class="empty-state">No students enrolled.</div></td></tr>`}</tbody></table></div>
      </div>`;
  }).join("");
};

/* ============================================================
   STUDENT VIEWS
   ============================================================ */

RENDERERS.student.dashboard = function () {
  setViewHeader("My Dashboard", "Welcome back, " + SESSION.name);
  const perf = DB.studentPerformanceSummary(SESSION.id);
  const att = DB.studentAttendancePct(SESSION.id);
  viewRoot().innerHTML = `
    <div class="grid grid-3">
      <div class="stat-card"><span class="stat-label">Class</span><span class="stat-value" style="font-size:18px;">${classLabel(SESSION.classId, SESSION.section)}</span><span class="stat-note">Roll ${esc(SESSION.rollNo || "-")}</span></div>
      <div class="stat-card"><span class="stat-label">Attendance</span><span class="stat-value">${att !== null ? att + "%" : "-"}</span></div>
      <div class="stat-card"><span class="stat-label">Average marks</span><span class="stat-value">${perf.avgPct !== null ? perf.avgPct + "%" : "-"}</span><span class="stat-note">${perf.count} exam entries</span></div>
    </div>
    <div class="panel" style="margin-top:20px;">
      <div class="panel-head"><h3>Quick actions</h3></div>
      <div class="panel-toolbar">
        <button class="btn btn-primary" onclick="navigateTo('myMarks')">View my marks</button>
        <button class="btn btn-ghost" onclick="navigateTo('documents')">Download marksheet / certificate</button>
      </div>
    </div>
  `;
};

RENDERERS.student.myAttendance = function () {
  setViewHeader("My Attendance", "Your daily attendance history");
  const history = DB.getStudentAttendanceHistory(SESSION.id);
  const pct = DB.studentAttendancePct(SESSION.id);
  viewRoot().innerHTML = `
    <div class="panel">
      <div class="panel-head"><h3>Overall attendance: ${pct !== null ? pct + "%" : "No records yet"}</h3></div>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead>
      <tbody>${history.map(h => `<tr><td>${h.date}</td><td>${statusBadge(h.status)}</td></tr>`).join("")
        || `<tr><td colspan="2"><div class="empty-state">No attendance recorded yet.</div></td></tr>`}</tbody></table></div>
    </div>
  `;
};

RENDERERS.student.myMarks = function () {
  setViewHeader("My Marks", "Your results across all exams and subjects");
  const marks = DB.getMarksForStudent(SESSION.id);
  const byExam = {};
  marks.forEach(m => { (byExam[m.examType] = byExam[m.examType] || []).push(m); });
  const examTypes = Object.keys(byExam);
  if (!examTypes.length) {
    viewRoot().innerHTML = `<div class="panel"><div class="empty-state">No marks have been entered yet.</div></div>`;
    return;
  }
  viewRoot().innerHTML = examTypes.map(exam => {
    const rows = byExam[exam];
    const obt = rows.reduce((a, r) => a + Number(r.marksObtained), 0);
    const max = rows.reduce((a, r) => a + Number(r.maxMarks), 0);
    return `
      <div class="panel">
        <div class="panel-head"><h3>${esc(exam)}</h3><span class="badge badge-warn">${Math.round(obt / max * 1000) / 10}%</span></div>
        <div class="table-wrap"><table><thead><tr><th>Subject</th><th>Marks obtained</th><th>Out of</th></tr></thead>
        <tbody>${rows.map(r => {
          const s = DB.getSubject(r.subjectId);
          return `<tr><td>${s ? esc(s.name) : "-"}</td><td>${r.marksObtained}</td><td>${r.maxMarks}</td></tr>`;
        }).join("")}</tbody></table></div>
      </div>`;
  }).join("");
};

/* ---------- Documents: marksheet + certificate (PDF via jsPDF) ---------- */
RENDERERS.student.documents = function () {
  setViewHeader("Marksheet & Certificate", "Download your official annual documents as PDF");
  const marks = DB.getMarksForStudent(SESSION.id, "Annual Exam");
  viewRoot().innerHTML = `
    <div class="grid grid-2">
      <div class="panel">
        <div class="panel-head"><h3>Annual Marksheet</h3></div>
        ${marks.length
          ? `<p class="chip-meta" style="margin-bottom:14px;">Based on your Annual Exam scores across ${marks.length} subject(s).</p>
             <button class="btn btn-primary" onclick="downloadMarksheetPDF()">Download marksheet (PDF)</button>`
          : `<div class="empty-state">Your Annual Exam marks haven't been entered yet. Check back after results are published.</div>`}
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Certificate</h3></div>
        <p class="chip-meta" style="margin-bottom:14px;">A certificate of study confirming your enrolment for the current session.</p>
        <button class="btn btn-accent" onclick="downloadCertificatePDF()">Download certificate (PDF)</button>
      </div>
    </div>
  `;
};

function downloadMarksheetPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const db = DB.get();
  const marks = DB.getMarksForStudent(SESSION.id, "Annual Exam");
  const obt = marks.reduce((a, r) => a + Number(r.marksObtained), 0);
  const max = marks.reduce((a, r) => a + Number(r.maxMarks), 0);
  const pct = max ? Math.round((obt / max) * 1000) / 10 : 0;
  const grade = pct >= 90 ? "A+" : pct >= 75 ? "A" : pct >= 60 ? "B" : pct >= 40 ? "C" : "D";

  doc.setDrawColor(43, 63, 99);
  doc.setLineWidth(1);
  doc.rect(10, 10, 190, 277);

  doc.setFont("times", "bold"); doc.setFontSize(20); doc.setTextColor(43, 63, 99);
  doc.text(db.meta.schoolName, 105, 30, { align: "center" });
  doc.setFontSize(11); doc.setFont("times", "normal"); doc.setTextColor(90, 90, 90);
  doc.text("Academic Session " + db.meta.session, 105, 38, { align: "center" });

  doc.setDrawColor(200); doc.line(20, 44, 190, 44);
  doc.setFontSize(15); doc.setFont("times", "bold"); doc.setTextColor(30, 30, 30);
  doc.text("Annual Examination Marksheet", 105, 55, { align: "center" });

  doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.setTextColor(20, 20, 20);
  doc.text("Student name: " + SESSION.name, 20, 70);
  doc.text("Roll number: " + (SESSION.rollNo || "-"), 20, 78);
  doc.text("Class: " + classLabel(SESSION.classId, SESSION.section), 20, 86);
  doc.text("Date issued: " + todayISO(), 140, 70);

  const tableRows = marks.map(m => {
    const s = DB.getSubject(m.subjectId);
    const p = Math.round((m.marksObtained / m.maxMarks) * 1000) / 10;
    return [s ? s.name : "-", String(m.maxMarks), String(m.marksObtained), p + "%"];
  });
  doc.autoTable({
    startY: 95,
    head: [["Subject", "Max marks", "Marks obtained", "Percentage"]],
    body: tableRows,
    theme: "grid",
    headStyles: { fillColor: [43, 63, 99], textColor: 255 },
    styles: { font: "helvetica", fontSize: 10.5 }
  });

  const finalY = doc.lastAutoTable.finalY + 12;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12);
  doc.text("Total: " + obt + " / " + max + "   |   Percentage: " + pct + "%   |   Grade: " + grade, 20, finalY);

  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(120, 120, 120);
  doc.text("This is a system-generated document from the Sunrise ERP student records system.", 20, finalY + 20);

  doc.setFont("times", "italic"); doc.setFontSize(11); doc.setTextColor(60, 60, 60);
  doc.text("_____________________", 140, finalY + 40);
  doc.text("Principal / Administrator", 140, finalY + 46);

  doc.save(SESSION.name.replace(/\s+/g, "_") + "_Annual_Marksheet.pdf");
  toast("Marksheet downloaded", "success");
}

function downloadCertificatePDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape" });
  const db = DB.get();

  doc.setDrawColor(192, 138, 62); doc.setLineWidth(2);
  doc.rect(12, 12, 273, 185);
  doc.setDrawColor(43, 63, 99); doc.setLineWidth(0.6);
  doc.rect(17, 17, 263, 175);

  doc.setFont("times", "bold"); doc.setFontSize(26); doc.setTextColor(43, 63, 99);
  doc.text(db.meta.schoolName, 148.5, 45, { align: "center" });

  doc.setFontSize(13); doc.setFont("times", "italic"); doc.setTextColor(120, 120, 120);
  doc.text("Certificate of Study", 148.5, 56, { align: "center" });

  doc.setDrawColor(192, 138, 62); doc.circle(148.5, 75, 12);
  doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(192, 138, 62);
  doc.text("SEAL", 148.5, 77, { align: "center" });

  doc.setFont("times", "normal"); doc.setFontSize(13); doc.setTextColor(30, 30, 30);
  doc.text("This is to certify that", 148.5, 100, { align: "center" });

  doc.setFont("times", "bold"); doc.setFontSize(22); doc.setTextColor(43, 63, 99);
  doc.text(SESSION.name, 148.5, 114, { align: "center" });

  doc.setFont("times", "normal"); doc.setFontSize(13); doc.setTextColor(30, 30, 30);
  doc.text(
    "Roll number " + (SESSION.rollNo || "-") + ", is a bona fide student of " +
    classLabel(SESSION.classId, SESSION.section) + " for the academic session " + db.meta.session + ",",
    148.5, 126, { align: "center", maxWidth: 230 }
  );
  doc.text("and their conduct and progress during this period have been satisfactory.", 148.5, 134, { align: "center", maxWidth: 230 });

  doc.setFontSize(11); doc.setTextColor(80, 80, 80);
  doc.text("Issued on " + todayISO(), 148.5, 150, { align: "center" });

  doc.setFont("times", "italic"); doc.setFontSize(11); doc.setTextColor(60, 60, 60);
  doc.text("_____________________", 60, 175);
  doc.text("Class Teacher", 60, 181);
  doc.text("_____________________", 220, 175);
  doc.text("Principal / Administrator", 220, 181);

  doc.save(SESSION.name.replace(/\s+/g, "_") + "_Certificate.pdf");
  toast("Certificate downloaded", "success");
}
