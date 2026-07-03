/* ============================================================
   SUNRISE ERP — DATA LAYER
   All "database" state lives in localStorage under DB_KEY.
   Every function here is a pure read/write helper — no DOM code.
   ============================================================ */

const DB_KEY = "sunrise_erp_db_v1";

function uid(prefix) {
  return prefix + "_" + Math.random().toString(36).slice(2, 9);
}

/* ---------- default / seed data ---------- */
function buildSeedDB() {
  const classes = [];
  for (let i = 1; i <= 10; i++) {
    const hasSections = i >= 9; // classes 9 & 10 start with sections by default
    classes.push({
      id: "class_" + i,
      name: "Class " + i,
      order: i,
      hasSections: hasSections,
      sections: hasSections ? ["A", "B"] : [""]
    });
  }

  const teacherId = "t_seed1";
  const studentId = "s_seed1";

  const subjects = [
    { id: uid("sub"), classId: "class_9", section: "A", name: "Mathematics", teacherId: teacherId },
    { id: uid("sub"), classId: "class_9", section: "A", name: "Science", teacherId: teacherId },
    { id: uid("sub"), classId: "class_9", section: "A", name: "English", teacherId: teacherId }
  ];

  return {
    meta: { schoolName: "Sunrise Public School", session: "2026-27" },
    users: [
      { id: "admin_1", role: "admin", name: "Admin Office", username: "admin", password: "admin123" },
      {
        id: teacherId, role: "teacher", name: "Riya Mehta", username: "rmehta", password: "teach123",
        subjectIds: subjects.map(s => s.id),
        classTeacherOf: { classId: "class_9", section: "A" }
      },
      {
        id: studentId, role: "student", name: "Aarav Sharma", username: "aarav01", password: "stud123",
        classId: "class_9", section: "A", rollNo: "9A-01"
      }
    ],
    classes: classes,
    subjects: subjects,
    studentAttendance: [],
    teacherAttendance: [],
    marks: []
  };
}

function loadDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    const seeded = buildSeedDB();
    localStorage.setItem(DB_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    const seeded = buildSeedDB();
    localStorage.setItem(DB_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

/* ---------- generic getters ---------- */
const DB = {
  get: loadDB,
  save: saveDB,

  resetAll() {
    localStorage.removeItem(DB_KEY);
    return loadDB();
  },

  // ---------- users ----------
  findUser(username, role) {
    const db = loadDB();
    return db.users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.role === role) || null;
  },
  getUserById(id) {
    return loadDB().users.find(u => u.id === id) || null;
  },
  listUsers(role) {
    const db = loadDB();
    return role ? db.users.filter(u => u.role === role) : db.users;
  },
  usernameTaken(username, excludeId) {
    const db = loadDB();
    return db.users.some(u => u.username.toLowerCase() === username.toLowerCase() && u.id !== excludeId);
  },
  addUser(user) {
    const db = loadDB();
    user.id = uid(user.role[0]);
    db.users.push(user);
    saveDB(db);
    return user;
  },
  updateUser(id, patch) {
    const db = loadDB();
    const u = db.users.find(x => x.id === id);
    if (!u) return null;
    Object.assign(u, patch);
    saveDB(db);
    return u;
  },
  deleteUser(id) {
    const db = loadDB();
    db.users = db.users.filter(u => u.id !== id);
    saveDB(db);
  },
  changePassword(id, newPassword) {
    return this.updateUser(id, { password: newPassword });
  },

  // ---------- classes / sections ----------
  listClasses() {
    return loadDB().classes.sort((a, b) => a.order - b.order);
  },
  getClass(id) {
    return loadDB().classes.find(c => c.id === id) || null;
  },
  setClassSections(classId, hasSections, sections) {
    const db = loadDB();
    const c = db.classes.find(x => x.id === classId);
    if (!c) return null;
    c.hasSections = hasSections;
    c.sections = hasSections ? (sections && sections.length ? sections : ["A", "B"]) : [""];
    saveDB(db);
    return c;
  },

  // ---------- subjects ----------
  listSubjects(filter) {
    const db = loadDB();
    return db.subjects.filter(s => {
      if (filter?.classId && s.classId !== filter.classId) return false;
      if (filter?.section !== undefined && s.section !== filter.section) return false;
      if (filter?.teacherId && s.teacherId !== filter.teacherId) return false;
      return true;
    });
  },
  getSubject(id) {
    return loadDB().subjects.find(s => s.id === id) || null;
  },
  addSubject(subject) {
    const db = loadDB();
    subject.id = uid("sub");
    db.subjects.push(subject);
    saveDB(db);
    return subject;
  },
  updateSubject(id, patch) {
    const db = loadDB();
    const s = db.subjects.find(x => x.id === id);
    if (!s) return null;
    Object.assign(s, patch);
    saveDB(db);
    return s;
  },
  deleteSubject(id) {
    const db = loadDB();
    db.subjects = db.subjects.filter(s => s.id !== id);
    db.marks = db.marks.filter(m => m.subjectId !== id);
    saveDB(db);
  },

  // ---------- student attendance ----------
  getStudentAttendanceForDate(classId, section, date) {
    const db = loadDB();
    return db.studentAttendance.filter(a => a.classId === classId && a.section === section && a.date === date);
  },
  saveStudentAttendanceBatch(records) {
    // records: [{classId, section, date, studentId, status, markedBy}]
    const db = loadDB();
    records.forEach(r => {
      const existing = db.studentAttendance.find(
        a => a.classId === r.classId && a.section === r.section && a.date === r.date && a.studentId === r.studentId
      );
      if (existing) {
        existing.status = r.status;
        existing.markedBy = r.markedBy;
      } else {
        r.id = uid("att");
        db.studentAttendance.push(r);
      }
    });
    saveDB(db);
  },
  getStudentAttendanceHistory(studentId) {
    const db = loadDB();
    return db.studentAttendance
      .filter(a => a.studentId === studentId)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },

  // ---------- teacher attendance (clock in/out) ----------
  getTeacherAttendanceToday(teacherId, date) {
    const db = loadDB();
    return db.teacherAttendance.find(a => a.teacherId === teacherId && a.date === date) || null;
  },
  clockIn(teacherId, date, time) {
    const db = loadDB();
    let rec = db.teacherAttendance.find(a => a.teacherId === teacherId && a.date === date);
    if (!rec) {
      rec = { id: uid("tatt"), teacherId, date, entryTime: time, exitTime: null };
      db.teacherAttendance.push(rec);
    } else {
      rec.entryTime = time;
    }
    saveDB(db);
    return rec;
  },
  clockOut(teacherId, date, time) {
    const db = loadDB();
    const rec = db.teacherAttendance.find(a => a.teacherId === teacherId && a.date === date);
    if (rec) {
      rec.exitTime = time;
      saveDB(db);
    }
    return rec;
  },
  getTeacherAttendanceHistory(teacherId) {
    const db = loadDB();
    return db.teacherAttendance
      .filter(a => a.teacherId === teacherId)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  listAllTeacherAttendance() {
    const db = loadDB();
    return db.teacherAttendance.sort((a, b) => (a.date < b.date ? 1 : -1));
  },

  // ---------- marks ----------
  listStudentsOf(classId, section) {
    const db = loadDB();
    return db.users.filter(u => u.role === "student" && u.classId === classId && u.section === section);
  },
  saveMarksBatch(records) {
    // records: [{studentId, subjectId, examType, marksObtained, maxMarks, enteredBy}]
    const db = loadDB();
    records.forEach(r => {
      const existing = db.marks.find(
        m => m.studentId === r.studentId && m.subjectId === r.subjectId && m.examType === r.examType
      );
      if (existing) {
        existing.marksObtained = r.marksObtained;
        existing.maxMarks = r.maxMarks;
        existing.enteredBy = r.enteredBy;
      } else {
        r.id = uid("mk");
        db.marks.push(r);
      }
    });
    saveDB(db);
  },
  getMarksForStudent(studentId, examType) {
    const db = loadDB();
    return db.marks.filter(m => m.studentId === studentId && (!examType || m.examType === examType));
  },
  getMarksForSubjectExam(subjectId, examType) {
    const db = loadDB();
    return db.marks.filter(m => m.subjectId === subjectId && m.examType === examType);
  },
  listExamTypesUsed() {
    const db = loadDB();
    return [...new Set(db.marks.map(m => m.examType))];
  },

  // ---------- performance analytics ----------
  studentPerformanceSummary(studentId) {
    const db = loadDB();
    const rows = db.marks.filter(m => m.studentId === studentId);
    if (!rows.length) return { avgPct: null, count: 0 };
    let obt = 0, max = 0;
    rows.forEach(r => { obt += Number(r.marksObtained); max += Number(r.maxMarks); });
    return { avgPct: max ? Math.round((obt / max) * 1000) / 10 : null, count: rows.length };
  },
  studentAttendancePct(studentId) {
    const db = loadDB();
    const rows = db.studentAttendance.filter(a => a.studentId === studentId);
    if (!rows.length) return null;
    const present = rows.filter(r => r.status === "P").length;
    return Math.round((present / rows.length) * 1000) / 10;
  },
  teacherAttendancePct(teacherId) {
    const db = loadDB();
    const rows = db.teacherAttendance.filter(a => a.teacherId === teacherId);
    if (!rows.length) return null;
    const onTime = rows.filter(r => r.entryTime && r.exitTime).length;
    return Math.round((onTime / rows.length) * 1000) / 10;
  },
  teacherMarksComplianceCount(teacherId) {
    const db = loadDB();
    return db.marks.filter(m => m.enteredBy === teacherId).length;
  }
};
