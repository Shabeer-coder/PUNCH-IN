export type SubtaskStatus = "in-progress" | "paused" | "done";

export interface Subtask {
  id: string;
  title: string;
  status: SubtaskStatus;
}

export interface MainTask {
  id: string;
  title: string;
  subtasks: Subtask[];
}

export interface DayRecord {
  employeeName: string;
  date: string; // YYYY-MM-DD
  punchIn: string | null; // ISO time
  punchOut: string | null;
  tasks: MainTask[];
}

const CURRENT_USER_KEY = "att_current_user";
const RECORDS_KEY = "att_records";
const EMPLOYEES_KEY = "att_employees";

export function getCurrentUser(): string | null {
  return localStorage.getItem(CURRENT_USER_KEY);
}

export function setCurrentUser(name: string) {
  localStorage.setItem(CURRENT_USER_KEY, name);
  const employees = getEmployees();
  if (!employees.includes(name)) {
    employees.push(name);
    localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(employees));
  }
}

export function logout() {
  localStorage.removeItem(CURRENT_USER_KEY);
}

export function getEmployees(): string[] {
  try {
    return JSON.parse(localStorage.getItem(EMPLOYEES_KEY) || "[]");
  } catch {
    return [];
  }
}

function getAllRecords(): DayRecord[] {
  try {
    return JSON.parse(localStorage.getItem(RECORDS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveAllRecords(records: DayRecord[]) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getRecord(name: string, date: string): DayRecord | null {
  return getAllRecords().find(r => r.employeeName === name && r.date === date) || null;
}

export function getOrCreateRecord(name: string, date: string): DayRecord {
  let record = getRecord(name, date);
  if (!record) {
    record = { employeeName: name, date, punchIn: null, punchOut: null, tasks: [] };
    const all = getAllRecords();
    all.push(record);
    saveAllRecords(all);
  }
  return record;
}

export function updateRecord(name: string, date: string, updater: (r: DayRecord) => DayRecord) {
  const all = getAllRecords();
  const idx = all.findIndex(r => r.employeeName === name && r.date === date);
  if (idx >= 0) {
    all[idx] = updater(all[idx]);
  } else {
    const newRec: DayRecord = { employeeName: name, date, punchIn: null, punchOut: null, tasks: [] };
    all.push(updater(newRec));
  }
  saveAllRecords(all);
}

export function punchIn(name: string) {
  const date = getTodayStr();
  getOrCreateRecord(name, date);
  updateRecord(name, date, r => ({ ...r, punchIn: new Date().toISOString() }));
}

export function punchOut(name: string) {
  const date = getTodayStr();
  updateRecord(name, date, r => ({ ...r, punchOut: new Date().toISOString() }));
}

export function addMainTask(name: string, date: string, title: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: [...r.tasks, { id: crypto.randomUUID(), title, subtasks: [] }],
  }));
}

export function deleteMainTask(name: string, date: string, taskId: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.filter(t => t.id !== taskId),
  }));
}

export function editMainTask(name: string, date: string, taskId: string, newTitle: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.map(t => t.id === taskId ? { ...t, title: newTitle } : t),
  }));
}

export function addSubtask(name: string, date: string, taskId: string, title: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.map(t =>
      t.id === taskId
        ? { ...t, subtasks: [...t.subtasks, { id: crypto.randomUUID(), title, status: "in-progress" }] }
        : t
    ),
  }));
}

export function setSubtaskStatus(name: string, date: string, taskId: string, subtaskId: string, status: SubtaskStatus) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.map(t =>
      t.id === taskId
        ? {
            ...t,
            subtasks: t.subtasks.map(s =>
              s.id === subtaskId
                ? { ...s, status }
                : s
            ),
          }
        : t
    ),
  }));
}

// Keep backward compat
export function toggleSubtaskStatus(name: string, date: string, taskId: string, subtaskId: string) {
  const record = getRecord(name, date);
  if (!record) return;
  const task = record.tasks.find(t => t.id === taskId);
  if (!task) return;
  const sub = task.subtasks.find(s => s.id === subtaskId);
  if (!sub) return;
  const next: SubtaskStatus = sub.status === "done" ? "in-progress" : sub.status === "in-progress" ? "done" : "in-progress";
  setSubtaskStatus(name, date, taskId, subtaskId, next);
}

export function deleteSubtask(name: string, date: string, taskId: string, subtaskId: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.map(t =>
      t.id === taskId
        ? { ...t, subtasks: t.subtasks.filter(s => s.id !== subtaskId) }
        : t
    ),
  }));
}

export function editSubtask(name: string, date: string, taskId: string, subtaskId: string, newTitle: string) {
  updateRecord(name, date, r => ({
    ...r,
    tasks: r.tasks.map(t =>
      t.id === taskId
        ? { ...t, subtasks: t.subtasks.map(s => s.id === subtaskId ? { ...s, title: newTitle } : s) }
        : t
    ),
  }));
}

export function getRecordsForDate(date: string): DayRecord[] {
  return getAllRecords().filter(r => r.date === date);
}

export function getRecordsForMonth(name: string, yearMonth: string): DayRecord[] {
  return getAllRecords().filter(r => r.employeeName === name && r.date.startsWith(yearMonth));
}

export function getAllRecordsForMonth(yearMonth: string): DayRecord[] {
  return getAllRecords().filter(r => r.date.startsWith(yearMonth));
}

export function formatTime(iso: string | null): string {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function getDuration(punchIn: string | null, punchOut: string | null): string {
  if (!punchIn) return "0h 0m";
  const end = punchOut ? new Date(punchOut) : new Date();
  const diff = end.getTime() - new Date(punchIn).getTime();
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return `${h}h ${m}m`;
}

export function generateReport(record: DayRecord): string {
  const outTime = record.punchOut ? formatTime(record.punchOut) : "NOT YET";
  let report = `Task List : ${record.employeeName} ${record.date} OUT ${outTime}\n`;
  report += "-----------------------------------\n";
  for (const task of record.tasks) {
    report += `\n🔹 ${task.title}\n`;
    for (const sub of task.subtasks) {
      const icon = sub.status === "done" ? "✅" : sub.status === "paused" ? "⏸️" : "🔶";
      report += `   ${icon} ${sub.title}\n`;
    }
  }
  report += "\n-----------------------------------";
  return report;
}

export function hasUnfinishedTasks(record: DayRecord): boolean {
  return record.tasks.some(t => t.subtasks.some(s => s.status !== "done"));
}
