import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { setCurrentUser } from "@/lib/storage";
import { ClipboardCheck } from "lucide-react";

const Login = () => {
  const [name, setName] = useState("");
  const [isManager, setIsManager] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCurrentUser(trimmed);
    navigate(isManager ? "/manager" : "/dashboard");
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <ClipboardCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">AttendTrack</h1>
          <p className="text-muted-foreground text-sm text-center">
            Punch in, track tasks, generate reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium mb-1.5">
              Your Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="w-full rounded-lg border border-input bg-card px-4 py-3 text-sm outline-none transition-shadow focus:ring-2 focus:ring-ring/30 placeholder:text-muted-foreground"
              autoFocus
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none text-sm">
            <input
              type="checkbox"
              checked={isManager}
              onChange={e => setIsManager(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            <span className="text-muted-foreground">Sign in as Manager</span>
          </label>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none shadow-md shadow-primary/15"
          >
            Continue
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
