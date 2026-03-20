import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser, getEmployees, getRecordsForDate, getRecordsForMonth,
  getAllRecordsForMonth, formatTime, getDuration, generateReport, getTodayStr, logout,
  type DayRecord,
} from "@/lib/storage";
import { LogOut, Calendar, Users, BarChart3, ClipboardList, Download, FileText, FileSpreadsheet } from "lucide-react";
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
  // Group records by employee
  const byEmployee = new Map<string, DayRecord[]>();
  for (const rec of records) {
    const list = byEmployee.get(rec.employeeName) || [];
    list.push(rec);
    byEmployee.set(rec.employeeName, list);
  }

  const rows: TaskRow[] = [];
  let serialNo = 1;

  for (const [empName, empRecords] of byEmployee) {
    // Sort by date
    empRecords.sort((a, b) => a.date.localeCompare(b.date));
    let isFirstRowForEmployee = true;

    for (const rec of empRecords) {
      const dateStr = rec.date.split("-").reverse().join("-"); // DD-MM-YYYY
      let isFirstRowForDate = true;

      if (rec.tasks.length === 0) {
        // Day with no tasks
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
          // Main task with no subtasks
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
              status: sub.status === "done" ? "Done" : "In progress",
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
    headStyles: { fillColor: [41, 128, 185] },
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

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold">Manager View</h1>
            <p className="text-xs text-muted-foreground">Welcome, {name}</p>
          </div>
          <button onClick={handleLogout} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted transition-colors active:scale-95">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 space-y-6">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          <button
            onClick={() => setTab("daily")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${tab === "daily" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Calendar className="h-4 w-4" /> Daily
          </button>
          <button
            onClick={() => setTab("tasks")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${tab === "tasks" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <ClipboardList className="h-4 w-4" /> Task View
          </button>
          <button
            onClick={() => setTab("monthly")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all ${tab === "monthly" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <BarChart3 className="h-4 w-4" /> Monthly
          </button>
        </div>

        {/* Daily */}
        {tab === "daily" && (
          <section className="space-y-4 animate-fade-up">
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
            />

            {dailyRecords.length === 0 && (
              <div className="rounded-xl border bg-card p-8 text-center">
                <Users className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No records for this date.</p>
              </div>
            )}

            {dailyRecords.map(rec => (
              <div key={rec.employeeName} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-sm">{rec.employeeName}</h3>
                    <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>In: {formatTime(rec.punchIn)}</span>
                      <span>Out: {formatTime(rec.punchOut)}</span>
                      <span>Duration: {getDuration(rec.punchIn, rec.punchOut)}</span>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold ${rec.punchOut ? "text-status-done" : rec.punchIn ? "text-status-progress" : "text-status-idle"}`}>
                    ● {rec.punchOut ? "Completed" : rec.punchIn ? "Working" : "Absent"}
                  </span>
                </div>

                <button
                  onClick={() => setExpandedReport(expandedReport === rec.employeeName ? null : rec.employeeName)}
                  className="text-xs text-primary hover:underline"
                >
                  {expandedReport === rec.employeeName ? "Hide Report" : "View Report"}
                </button>

                {expandedReport === rec.employeeName && (
                  <pre className="mt-3 rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap font-mono animate-fade-in">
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
            <div className="flex flex-wrap gap-3">
              <select
                value={taskViewEmployee}
                onChange={e => setTaskViewEmployee(e.target.value)}
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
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
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            {taskRows.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => exportTaskRowsToCSV(taskRows, `tasks-${taskViewMonth}.csv`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors active:scale-95"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  onClick={() => exportTaskRowsToExcel(taskRows, `tasks-${taskViewMonth}.xlsx`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors active:scale-95"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
                <button
                  onClick={() => exportTaskRowsToPDF(taskRows, `tasks-${taskViewMonth}.pdf`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors active:scale-95"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            )}

            {taskRows.length === 0 ? (
              <div className="rounded-xl border bg-card p-8 text-center">
                <ClipboardList className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No task records found.</p>
              </div>
            ) : (
              <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/60">
                      <TableHead className="w-12 text-center font-semibold">NO</TableHead>
                      <TableHead className="w-36 font-semibold">EMPLOYEE</TableHead>
                      <TableHead className="font-semibold">TASK</TableHead>
                      <TableHead className="w-32 font-semibold">MODULE</TableHead>
                      <TableHead className="w-28 font-semibold">DATE</TableHead>
                      <TableHead className="w-28 font-semibold">STATUS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {taskRows.map((row, i) => (
                      <TableRow key={i} className={row.no !== null ? "border-t" : ""}>
                        <TableCell className="text-center tabular-nums text-muted-foreground font-medium">
                          {row.no ?? ""}
                        </TableCell>
                        <TableCell className="font-semibold">
                          {row.employeeName ?? ""}
                        </TableCell>
                        <TableCell>{row.task}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{row.module}</TableCell>
                        <TableCell className="tabular-nums text-xs">{row.no !== null ? row.startDate : ""}</TableCell>
                        <TableCell>
                          {row.status && (
                            <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                              row.status === "Done"
                                ? "bg-emerald-500/10 text-emerald-600"
                                : "bg-amber-500/10 text-amber-600"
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
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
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
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            {selectedEmployee ? (
              <div className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-semibold mb-4">{selectedEmployee} — {selectedMonth}</h3>
                {(() => {
                  const stats = getMonthlyStats();
                  return (
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.workingDays}</p>
                        <p className="text-xs text-muted-foreground mt-1">Working Days</p>
                      </div>
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.avgPunchIn}</p>
                        <p className="text-xs text-muted-foreground mt-1">Avg Punch In</p>
                      </div>
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.totalTasks}</p>
                        <p className="text-xs text-muted-foreground mt-1">Tasks Done</p>
                      </div>
                    </div>
                  );
                })()}

                {monthlyRecords.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Day-by-day</h4>
                    {monthlyRecords.map(rec => (
                      <div key={rec.date} className="flex items-center justify-between rounded-lg bg-background border px-3 py-2 text-sm">
                        <span className="font-medium tabular-nums">{rec.date}</span>
                        <div className="flex gap-3 text-xs text-muted-foreground">
                          <span>{formatTime(rec.punchIn)}</span>
                          <span>→</span>
                          <span>{formatTime(rec.punchOut)}</span>
                          <span className="font-medium text-foreground">{getDuration(rec.punchIn, rec.punchOut)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border bg-card p-8 text-center">
                <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Select an employee to view summary.</p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Manager;
