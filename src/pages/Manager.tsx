import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser, getEmployees, getRecordsForDate, getRecordsForMonth,
  getAllRecordsForMonth, formatTime, getDuration, generateReport, getTodayStr, logout,
  type DayRecord,
} from "@/lib/storage";
import { LogOut, Calendar, Users, BarChart3, ClipboardList, Download, FileText, FileSpreadsheet, TrendingUp, Clock, CheckCircle2 } from "lucide-react";
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from "@/components/ui/table";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface TaskRow {
  no: number | null;
  employeeName: string | null;
  task: string;
  module: string;
  startDate: string;
  status: string;
}

function buildTaskRows(records: DayRecord[]): TaskRow[] {
  const byEmployee = new Map<string, DayRecord[]>();
  for (const rec of records) {
    const list = byEmployee.get(rec.employeeName) || [];
    list.push(rec);
    byEmployee.set(rec.employeeName, list);
  }

  const rows: TaskRow[] = [];
  let serialNo = 1;

  for (const [empName, empRecords] of byEmployee) {
    empRecords.sort((a, b) => a.date.localeCompare(b.date));
    let isFirstRowForEmployee = true;

    for (const rec of empRecords) {
      const dateStr = rec.date.split("-").reverse().join("-");
      let isFirstRowForDate = true;

      if (rec.tasks.length === 0) {
        rows.push({
          no: serialNo,
          employeeName: isFirstRowForEmployee ? empName : null,
          task: "",
          module: "",
          startDate: dateStr,
          status: "",
        });
        isFirstRowForEmployee = false;
        serialNo++;
        continue;
      }

      for (const task of rec.tasks) {
        if (task.subtasks.length === 0) {
          rows.push({
            no: isFirstRowForDate ? serialNo : null,
            employeeName: isFirstRowForEmployee ? empName : null,
            task: task.title,
            module: "",
            startDate: dateStr,
            status: "",
          });
          isFirstRowForEmployee = false;
          isFirstRowForDate = false;
        } else {
          for (const sub of task.subtasks) {
            rows.push({
              no: isFirstRowForDate ? serialNo : null,
              employeeName: isFirstRowForEmployee ? empName : null,
              task: sub.title,
              module: task.title,
              startDate: dateStr,
              status: sub.status === "done" ? "Done" : sub.status === "paused" ? "Paused" : "In progress",
            });
            isFirstRowForEmployee = false;
            isFirstRowForDate = false;
          }
        }
      }
      serialNo++;
    }
  }

  return rows;
}

function exportTaskRowsToCSV(rows: TaskRow[], filename: string) {
  const header = "NO,EMPLOYEE NAME,TASK,MODULE,START DATE,STATUS\n";
  const csv = header + rows.map(r =>
    [r.no ?? "", r.employeeName ?? "", `"${r.task.replace(/"/g, '""')}"`, `"${r.module.replace(/"/g, '""')}"`, r.no !== null ? r.startDate : "", r.status].join(",")
  ).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
}

function exportTaskRowsToExcel(rows: TaskRow[], filename: string) {
  const data = rows.map(r => ({
    NO: r.no ?? "",
    "EMPLOYEE NAME": r.employeeName ?? "",
    TASK: r.task,
    MODULE: r.module,
    "START DATE": r.no !== null ? r.startDate : "",
    STATUS: r.status,
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = [{ wch: 5 }, { wch: 18 }, { wch: 50 }, { wch: 16 }, { wch: 12 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  XLSX.writeFile(wb, filename);
}

function exportTaskRowsToPDF(rows: TaskRow[], filename: string) {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text("Task Report", 14, 15);
  autoTable(doc, {
    startY: 22,
    head: [["NO", "EMPLOYEE NAME", "TASK", "MODULE", "START DATE", "STATUS"]],
    body: rows.map(r => [
      r.no ?? "",
      r.employeeName ?? "",
      r.task,
      r.module,
      r.no !== null ? r.startDate : "",
      r.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [41, 128, 115] },
    columnStyles: {
      0: { cellWidth: 12 },
      1: { cellWidth: 35 },
      2: { cellWidth: 90 },
      3: { cellWidth: 30 },
      4: { cellWidth: 25 },
      5: { cellWidth: 22 },
    },
  });
  doc.save(filename);
}

const Manager = () => {
  const navigate = useNavigate();
  const name = getCurrentUser();
  const [tab, setTab] = useState<"daily" | "monthly" | "tasks">("daily");
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [selectedMonth, setSelectedMonth] = useState(getTodayStr().slice(0, 7));
  const [taskViewMonth, setTaskViewMonth] = useState(getTodayStr().slice(0, 7));
  const [taskViewEmployee, setTaskViewEmployee] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [dailyRecords, setDailyRecords] = useState<DayRecord[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<DayRecord[]>([]);
  const [taskRows, setTaskRows] = useState<TaskRow[]>([]);
  const [expandedReport, setExpandedReport] = useState<string | null>(null);

  const employees = getEmployees();

  useEffect(() => {
    if (!name) navigate("/");
  }, [name]);

  useEffect(() => {
    setDailyRecords(getRecordsForDate(selectedDate));
  }, [selectedDate]);

  useEffect(() => {
    if (selectedEmployee) {
      setMonthlyRecords(getRecordsForMonth(selectedEmployee, selectedMonth));
    }
  }, [selectedEmployee, selectedMonth]);

  useEffect(() => {
    let records: DayRecord[];
    if (taskViewEmployee) {
      records = getRecordsForMonth(taskViewEmployee, taskViewMonth);
    } else {
      records = getAllRecordsForMonth(taskViewMonth);
    }
    setTaskRows(buildTaskRows(records));
  }, [taskViewMonth, taskViewEmployee]);

  const handleLogout = () => { logout(); navigate("/"); };

  const getMonthlyStats = () => {
    const workingDays = monthlyRecords.filter(r => r.punchIn).length;
    const totalTasks = monthlyRecords.reduce((acc, r) => acc + r.tasks.reduce((a, t) => a + t.subtasks.filter(s => s.status === "done").length, 0), 0);
    const punchInTimes = monthlyRecords.filter(r => r.punchIn).map(r => new Date(r.punchIn!));
    let avgPunchIn = "--:--";
    if (punchInTimes.length > 0) {
      const avgMs = punchInTimes.reduce((a, d) => a + (d.getHours() * 60 + d.getMinutes()), 0) / punchInTimes.length;
      const h = Math.floor(avgMs / 60);
      const m = Math.round(avgMs % 60);
      avgPunchIn = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
    }
    return { workingDays, totalTasks, avgPunchIn };
  };

  const tabs = [
    { key: "daily" as const, icon: Calendar, label: "Daily" },
    { key: "tasks" as const, icon: ClipboardList, label: "Task View" },
    { key: "monthly" as const, icon: BarChart3, label: "Monthly" },
  ];

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b glass">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl gradient-primary shadow-primary-glow">
              <TrendingUp className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Manager View</h1>
              <p className="text-xs text-muted-foreground">Welcome, {name}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-6">
        {/* Tabs */}
        <div className="flex gap-1 rounded-2xl bg-muted/70 p-1.5 border">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                tab === t.key
                  ? "bg-card shadow-card text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>

        {/* Daily */}
        {tab === "daily" && (
          <section className="space-y-4 animate-fade-up">
            <div className="flex items-center gap-3">
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="rounded-xl border border-input bg-card px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 transition-all"
              />
              <span className="text-xs text-muted-foreground">{dailyRecords.length} record(s)</span>
            </div>

            {dailyRecords.length === 0 && (
              <div className="rounded-2xl border bg-card p-10 text-center shadow-card">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted mb-3">
                  <Users className="h-7 w-7 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">No records for this date.</p>
              </div>
            )}

            {dailyRecords.map(rec => (
              <div key={rec.employeeName} className="rounded-2xl border bg-card p-5 shadow-card hover:shadow-card-hover transition-shadow">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{rec.employeeName}</h3>
                    <div className="flex gap-4 text-xs text-muted-foreground mt-1">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> In: {formatTime(rec.punchIn)}</span>
                      <span>Out: {formatTime(rec.punchOut)}</span>
                      <span className="font-medium text-foreground">{getDuration(rec.punchIn, rec.punchOut)}</span>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    rec.punchOut ? "bg-status-done/10 text-status-done" : rec.punchIn ? "bg-status-progress/10 text-status-progress" : "bg-status-idle/10 text-status-idle"
                  }`}>
                    {rec.punchOut ? <CheckCircle2 className="h-3 w-3" /> : null}
                    {rec.punchOut ? "Completed" : rec.punchIn ? "Working" : "Absent"}
                  </span>
                </div>

                <button
                  onClick={() => setExpandedReport(expandedReport === rec.employeeName ? null : rec.employeeName)}
                  className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  {expandedReport === rec.employeeName ? "Hide Report ↑" : "View Report →"}
                </button>

                {expandedReport === rec.employeeName && (
                  <pre className="mt-3 rounded-xl bg-muted/60 border p-4 text-xs leading-relaxed whitespace-pre-wrap font-mono animate-fade-in text-foreground">
                    {generateReport(rec)}
                  </pre>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Task View */}
        {tab === "tasks" && (
          <section className="space-y-4 animate-fade-up">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={taskViewEmployee}
                onChange={e => setTaskViewEmployee(e.target.value)}
                className="rounded-xl border border-input bg-card px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 transition-all"
              >
                <option value="">All Employees</option>
                {employees.map(emp => (
                  <option key={emp} value={emp}>{emp}</option>
                ))}
              </select>
              <input
                type="month"
                value={taskViewMonth}
                onChange={e => setTaskViewMonth(e.target.value)}
                className="rounded-xl border border-input bg-card px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 transition-all"
              />

              {taskRows.length > 0 && (
                <div className="flex gap-2 ml-auto">
                  <button
                    onClick={() => exportTaskRowsToCSV(taskRows, `tasks-${taskViewMonth}.csv`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button
                    onClick={() => exportTaskRowsToExcel(taskRows, `tasks-${taskViewMonth}.xlsx`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                  </button>
                  <button
                    onClick={() => exportTaskRowsToPDF(taskRows, `tasks-${taskViewMonth}.pdf`)}
                    className="inline-flex items-center gap-1.5 rounded-xl gradient-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all active:scale-95 shadow-sm"
                  >
                    <FileText className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              )}
            </div>

            {taskRows.length === 0 ? (
              <div className="rounded-2xl border bg-card p-10 text-center shadow-card">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted mb-3">
                  <ClipboardList className="h-7 w-7 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">No task records found.</p>
              </div>
            ) : (
              <div className="rounded-2xl border bg-card shadow-card overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 border-b-2 border-border">
                      <TableHead className="w-12 text-center font-bold text-xs uppercase tracking-wider text-muted-foreground">NO</TableHead>
                      <TableHead className="w-36 font-bold text-xs uppercase tracking-wider text-muted-foreground">Employee</TableHead>
                      <TableHead className="font-bold text-xs uppercase tracking-wider text-muted-foreground">Task</TableHead>
                      <TableHead className="w-32 font-bold text-xs uppercase tracking-wider text-muted-foreground">Module</TableHead>
                      <TableHead className="w-28 font-bold text-xs uppercase tracking-wider text-muted-foreground">Date</TableHead>
                      <TableHead className="w-28 font-bold text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {taskRows.map((row, i) => (
                      <TableRow key={i} className={`transition-colors hover:bg-muted/30 ${row.no !== null ? "border-t border-border" : "border-t-0"}`}>
                        <TableCell className="text-center tabular-nums text-muted-foreground font-semibold">
                          {row.no ?? ""}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground">
                          {row.employeeName ?? ""}
                        </TableCell>
                        <TableCell className="text-foreground">{row.task}</TableCell>
                        <TableCell>
                          {row.module && (
                            <span className="inline-block rounded-lg bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                              {row.module}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums text-xs text-muted-foreground">{row.no !== null ? row.startDate : ""}</TableCell>
                        <TableCell>
                          {row.status && (
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.status === "Done"
                                ? "bg-status-done/10 text-status-done"
                                : row.status === "Paused"
                                ? "bg-muted text-muted-foreground"
                                : "bg-status-progress/10 text-status-progress"
                            }`}>
                              {row.status}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        )}

        {/* Monthly */}
        {tab === "monthly" && (
          <section className="space-y-4 animate-fade-up">
            <div className="flex flex-wrap gap-3">
              <select
                value={selectedEmployee}
                onChange={e => setSelectedEmployee(e.target.value)}
                className="rounded-xl border border-input bg-card px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 transition-all"
              >
                <option value="">Select employee</option>
                {employees.map(emp => (
                  <option key={emp} value={emp}>{emp}</option>
                ))}
              </select>
              <input
                type="month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-input bg-card px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 transition-all"
              />
            </div>

            {selectedEmployee ? (
              <div className="rounded-2xl border bg-card p-6 shadow-card">
                <h3 className="font-bold text-foreground mb-5">{selectedEmployee} — {selectedMonth}</h3>
                {(() => {
                  const stats = getMonthlyStats();
                  return (
                    <div className="grid grid-cols-3 gap-4 text-center">
                      {[
                        { value: stats.workingDays, label: "Working Days", color: "gradient-primary" },
                        { value: stats.avgPunchIn, label: "Avg Punch In", color: "bg-accent" },
                        { value: stats.totalTasks, label: "Tasks Done", color: "bg-status-done/10" },
                      ].map(stat => (
                        <div key={stat.label} className={`rounded-xl p-5 ${stat.color === "gradient-primary" ? "gradient-primary text-primary-foreground" : stat.color}`}>
                          <p className={`text-3xl font-extrabold tabular-nums ${stat.color === "gradient-primary" ? "" : "text-foreground"}`}>{stat.value}</p>
                          <p className={`text-xs mt-1.5 font-medium ${stat.color === "gradient-primary" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{stat.label}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {monthlyRecords.length > 0 && (
                  <div className="mt-6 space-y-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Day-by-day</h4>
                    {monthlyRecords.map(rec => (
                      <div key={rec.date} className="flex items-center justify-between rounded-xl bg-background border px-4 py-3 text-sm hover:shadow-card transition-shadow">
                        <span className="font-semibold tabular-nums text-foreground">{rec.date}</span>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>{formatTime(rec.punchIn)}</span>
                          <span className="text-border">→</span>
                          <span>{formatTime(rec.punchOut)}</span>
                          <span className="font-bold text-foreground bg-muted px-2 py-0.5 rounded-md">{getDuration(rec.punchIn, rec.punchOut)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border bg-card p-10 text-center shadow-card">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted mb-3">
                  <BarChart3 className="h-7 w-7 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Select an employee to view summary.</p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Manager;
