import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser, getTodayStr, getOrCreateRecord, punchIn, punchOut,
  addMainTask, deleteMainTask, editMainTask, addSubtask, setSubtaskStatus,
  deleteSubtask, editSubtask, generateReport, hasUnfinishedTasks, formatTime,
  getDuration, getRecord, logout,
  type DayRecord, type MainTask, type SubtaskStatus,
} from "@/lib/storage";
import {
  LogOut, Clock, Plus, Trash2, Pencil, Check, X, ChevronDown, ChevronRight, Copy,
  Timer, CheckCircle2, ListTodo,
} from "lucide-react";
import { toast } from "sonner";

const Dashboard = () => {
  const navigate = useNavigate();
  const name = getCurrentUser();
  const today = getTodayStr();

  const [record, setRecord] = useState<DayRecord | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editingSubtask, setEditingSubtask] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [showReport, setShowReport] = useState(false);
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    if (!name) { navigate("/"); return; }
    reload();
  }, [name]);

  const reload = useCallback(() => {
    if (!name) return;
    const r = getOrCreateRecord(name, today);
    setRecord(r);
  }, [name, today]);

  useEffect(() => {
    if (!record?.punchIn || record.punchOut) return;
    const id = setInterval(() => {
      setElapsed(getDuration(record.punchIn, null));
    }, 10000);
    setElapsed(getDuration(record.punchIn, null));
    return () => clearInterval(id);
  }, [record?.punchIn, record?.punchOut]);

  if (!name || !record) return null;

  const status = !record.punchIn ? "Not Punched In" : record.punchOut ? "Completed" : "Working";
  const statusIcon = !record.punchIn ? <Clock className="h-3 w-3" /> : record.punchOut ? <CheckCircle2 className="h-3 w-3" /> : <Timer className="h-3 w-3" />;
  const statusColor = !record.punchIn ? "text-status-idle bg-status-idle/10" : record.punchOut ? "text-status-done bg-status-done/10" : "text-status-progress bg-status-progress/10";

  const handlePunchIn = () => { punchIn(name); reload(); toast.success("Punched in!"); };
  const handlePunchOut = () => {
    const fresh = getRecord(name, today);
    if (fresh && hasUnfinishedTasks(fresh)) {
      toast.warning("You have unfinished tasks! Mark them done or continue working.");
      return;
    }
    punchOut(name); reload(); toast.success("Punched out!");
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addMainTask(name, today, newTaskTitle.trim());
    setNewTaskTitle("");
    reload();
  };

  const handleAddSubtask = (taskId: string) => {
    const title = newSubtaskTitles[taskId]?.trim();
    if (!title) return;
    addSubtask(name, today, taskId, title);
    setNewSubtaskTitles(p => ({ ...p, [taskId]: "" }));
    reload();
  };

  const toggleExpand = (id: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const startEditTask = (t: MainTask) => {
    setEditingTask(t.id);
    setEditValue(t.title);
  };

  const saveEditTask = (taskId: string) => {
    if (editValue.trim()) editMainTask(name, today, taskId, editValue.trim());
    setEditingTask(null);
    reload();
  };

  const startEditSubtask = (subtaskId: string, currentTitle: string) => {
    setEditingSubtask(subtaskId);
    setEditValue(currentTitle);
  };

  const saveEditSubtask = (taskId: string, subtaskId: string) => {
    if (editValue.trim()) editSubtask(name, today, taskId, subtaskId, editValue.trim());
    setEditingSubtask(null);
    reload();
  };

  const reportText = generateReport(record);

  const handleCopyReport = () => {
    navigator.clipboard.writeText(reportText);
    toast.success("Report copied!");
  };

  const handleLogout = () => { logout(); navigate("/"); };

  const totalSubtasks = record.tasks.reduce((a, t) => a + t.subtasks.length, 0);
  const doneSubtasks = record.tasks.reduce((a, t) => a + t.subtasks.filter(s => s.status === "done").length, 0);
  const progressPercent = totalSubtasks > 0 ? Math.round((doneSubtasks / totalSubtasks) * 100) : 0;

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b glass">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold leading-tight text-foreground">{name}</h1>
            <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusColor}`}>
              {statusIcon} {status}
            </span>
            <button onClick={handleLogout} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-5">
        {/* Attendance Card */}
        <section className="rounded-2xl border bg-card p-5 shadow-card animate-fade-up">
          <div className="flex items-center gap-2 mb-5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg gradient-primary">
              <Clock className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <h2 className="font-semibold text-sm">Attendance</h2>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-sm mb-5">
            {[
              { label: "Punch In", value: formatTime(record.punchIn) },
              { label: "Punch Out", value: formatTime(record.punchOut) },
              { label: "Duration", value: record.punchOut ? getDuration(record.punchIn, record.punchOut) : record.punchIn ? elapsed : "0h 0m" },
            ].map(item => (
              <div key={item.label} className="rounded-xl bg-muted/60 p-3">
                <p className="text-muted-foreground text-[11px] font-medium mb-1">{item.label}</p>
                <p className="font-bold tabular-nums text-foreground">{item.value}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button
              onClick={handlePunchIn}
              disabled={!!record.punchIn}
              className="flex-1 rounded-xl gradient-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none shadow-primary-glow"
            >
              Punch In
            </button>
            <button
              onClick={handlePunchOut}
              disabled={!record.punchIn || !!record.punchOut}
              className="flex-1 rounded-xl border-2 border-primary py-3 text-sm font-semibold text-primary transition-all hover:bg-primary/5 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none"
            >
              Punch Out
            </button>
          </div>
        </section>

        {/* Tasks */}
        <section className="rounded-2xl border bg-card p-5 shadow-card animate-fade-up" style={{ animationDelay: "80ms" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent">
                <ListTodo className="h-3.5 w-3.5 text-accent-foreground" />
              </div>
              <h2 className="font-semibold text-sm">Tasks</h2>
            </div>
            {totalSubtasks > 0 && (
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-status-done transition-all duration-500" style={{ width: `${progressPercent}%` }} />
                </div>
                <span className="text-xs font-semibold text-muted-foreground tabular-nums">{progressPercent}%</span>
              </div>
            )}
          </div>

          {/* Add task form */}
          {record.punchIn && !record.punchOut && (
            <form onSubmit={handleAddTask} className="flex gap-2 mb-4">
              <input
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                placeholder="Add main task (module name)..."
                className="flex-1 rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/40 placeholder:text-muted-foreground transition-all"
              />
              <button type="submit" disabled={!newTaskTitle.trim()} className="rounded-xl gradient-primary px-4 py-2.5 text-primary-foreground transition-all hover:brightness-110 active:scale-95 disabled:opacity-30 shadow-primary-glow">
                <Plus className="h-4 w-4" />
              </button>
            </form>
          )}

          {record.tasks.length === 0 && (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted mb-3">
                <ListTodo className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">No tasks yet. Punch in and add your first task.</p>
            </div>
          )}

          <div className="space-y-2.5">
            {record.tasks.map(task => {
              const isExpanded = expandedTasks.has(task.id);
              const doneCount = task.subtasks.filter(s => s.status === "done").length;
              const total = task.subtasks.length;

              return (
                <div key={task.id} className="rounded-xl border bg-background overflow-hidden transition-shadow hover:shadow-card">
                  {/* Task header */}
                  <div className="flex items-center gap-2.5 px-4 py-3">
                    <button onClick={() => toggleExpand(task.id)} className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-all">
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>

                    {editingTask === task.id ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input value={editValue} onChange={e => setEditValue(e.target.value)} className="flex-1 rounded-lg border px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring/30" autoFocus onKeyDown={e => e.key === "Enter" && saveEditTask(task.id)} />
                        <button onClick={() => saveEditTask(task.id)} className="p-1.5 text-status-done hover:bg-status-done/10 rounded-md transition-colors"><Check className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setEditingTask(null)} className="p-1.5 text-muted-foreground hover:bg-muted rounded-md transition-colors"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="flex-1 text-sm font-semibold text-foreground">{task.title}</span>
                        {total > 0 && (
                          <span className={`text-xs font-semibold tabular-nums rounded-full px-2 py-0.5 ${doneCount === total ? "bg-status-done/10 text-status-done" : "bg-muted text-muted-foreground"}`}>
                            {doneCount}/{total}
                          </span>
                        )}
                        {!record.punchOut && (
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => startEditTask(task)} className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-all"><Pencil className="h-3.5 w-3.5" /></button>
                            <button onClick={() => { deleteMainTask(name, today, task.id); reload(); }} className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-all"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Subtasks */}
                  {isExpanded && (
                    <div className="border-t bg-muted/30 px-4 py-3 space-y-2">
                      {task.subtasks.map(sub => {
                        const statusConfig: Record<SubtaskStatus, { bg: string; text: string; label: string }> = {
                          "done": { bg: "bg-status-done/15 text-status-done", text: "text-status-done", label: "Done" },
                          "in-progress": { bg: "bg-status-progress/15 text-status-progress", text: "text-status-progress", label: "In Progress" },
                          "paused": { bg: "bg-muted text-muted-foreground", text: "text-muted-foreground", label: "Paused" },
                        };
                        const cfg = statusConfig[sub.status];

                        return (
                          <div key={sub.id} className="flex items-center gap-2.5 pl-8 group py-0.5">
                            {!record.punchOut ? (
                              <select
                                value={sub.status}
                                onChange={e => { setSubtaskStatus(name, today, task.id, sub.id, e.target.value as SubtaskStatus); reload(); }}
                                className={`rounded-lg px-2 py-1 text-[11px] font-semibold border-none outline-none cursor-pointer transition-all ${cfg.bg}`}
                              >
                                <option value="in-progress">In Progress</option>
                                <option value="paused">Paused</option>
                                <option value="done">Done</option>
                              </select>
                            ) : (
                              <span className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${cfg.bg}`}>
                                {cfg.label}
                              </span>
                            )}

                            {editingSubtask === sub.id ? (
                              <div className="flex flex-1 items-center gap-1.5">
                                <input value={editValue} onChange={e => setEditValue(e.target.value)} className="flex-1 rounded-lg border px-3 py-1 text-sm outline-none focus:ring-1 focus:ring-ring/30" autoFocus onKeyDown={e => e.key === "Enter" && saveEditSubtask(task.id, sub.id)} />
                                <button onClick={() => saveEditSubtask(task.id, sub.id)} className="p-1 text-status-done hover:bg-status-done/10 rounded-md"><Check className="h-3 w-3" /></button>
                                <button onClick={() => setEditingSubtask(null)} className="p-1 text-muted-foreground hover:bg-muted rounded-md"><X className="h-3 w-3" /></button>
                              </div>
                            ) : (
                              <>
                                <span className={`flex-1 text-sm ${sub.status === "done" ? "line-through text-muted-foreground" : sub.status === "paused" ? "text-muted-foreground italic" : "text-foreground"}`}>
                                  {sub.title}
                                </span>
                                {!record.punchOut && (
                                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => startEditSubtask(sub.id, sub.title)} className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md"><Pencil className="h-3 w-3" /></button>
                                    <button onClick={() => { deleteSubtask(name, today, task.id, sub.id); reload(); }} className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md"><Trash2 className="h-3 w-3" /></button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}

                      {/* Add subtask */}
                      {!record.punchOut && (
                        <div className="flex items-center gap-2 pl-8 pt-1">
                          <input
                            value={newSubtaskTitles[task.id] || ""}
                            onChange={e => setNewSubtaskTitles(p => ({ ...p, [task.id]: e.target.value }))}
                            placeholder="Add subtask..."
                            className="flex-1 rounded-lg border border-input bg-card px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring/30 placeholder:text-muted-foreground transition-all"
                            onKeyDown={e => e.key === "Enter" && handleAddSubtask(task.id)}
                          />
                          <button onClick={() => handleAddSubtask(task.id)} disabled={!newSubtaskTitles[task.id]?.trim()} className="p-1.5 text-primary disabled:opacity-30 hover:bg-primary/10 rounded-md transition-all">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Daily Report */}
        {record.punchOut && (
          <section className="rounded-2xl border bg-card p-5 shadow-card animate-fade-up" style={{ animationDelay: "160ms" }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-status-done/15">
                  <CheckCircle2 className="h-3.5 w-3.5 text-status-done" />
                </div>
                <h2 className="font-semibold text-sm">Daily Report</h2>
              </div>
              <div className="flex gap-2">
                <button onClick={handleCopyReport} className="flex items-center gap-1.5 rounded-lg gradient-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all active:scale-95 shadow-sm">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button onClick={() => setShowReport(!showReport)} className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-lg hover:bg-muted transition-all">
                  {showReport ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {showReport && (
              <pre className="rounded-xl bg-muted/60 border p-4 text-xs leading-relaxed whitespace-pre-wrap overflow-x-auto font-mono text-foreground">{reportText}</pre>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
