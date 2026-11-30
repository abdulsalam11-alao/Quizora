import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/context/AuthContext";

export default function StartPage() {
  const { status, signIn, register, login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "register" | "guest">("login");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "authenticated") return <Navigate to="/app" replace />;
  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4">
        <p className="text-sm text-ink-soft" role="status">Checking your session…</p>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "guest") {
        const cleanName = name.trim();
        if (!cleanName) {
          setError("Enter your name to continue.");
          return;
        }
        await signIn(cleanName);
      } else if (mode === "register") {
        await register(username.trim(), password);
      } else {
        await login(username.trim(), password);
      }
      navigate("/app", { replace: true });
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "We couldn’t start your session. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative isolate flex min-h-[calc(100vh-9rem)] items-center justify-center overflow-hidden px-4 py-12">
      <div className="pointer-events-none absolute -left-24 top-12 -z-10 h-64 w-64 rounded-full bg-brand-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-72 w-72 rounded-full bg-accent-100/70 blur-3xl" />
      <div className="grid w-full max-w-5xl items-center gap-10 md:grid-cols-[1fr_420px]">
        <div className="hidden md:block">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3 py-1.5 text-xs font-medium text-brand-700">
            <span className="h-2 w-2 rounded-full bg-brand-500" />
            A calmer way to study
          </div>
          <h1 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight text-ink lg:text-5xl">
            Make your study time <span className="text-brand-600">count.</span>
          </h1>
          <p className="mt-4 max-w-md text-base leading-7 text-ink-soft">
            Turn the notes you already have into focused practice. Create an account to keep your study materials and progress together.
          </p>
          <div className="mt-8 flex items-center gap-3 text-sm text-ink-soft">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-700">✓</span>
            Your account and study data stay private
          </div>
        </div>

        <Card className="w-full p-7 shadow-pop sm:p-9">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-brand-700">
            <span aria-hidden="true">←</span> Back to home
          </Link>
          <div className="mt-8">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <span className="text-xl" aria-hidden="true">✦</span>
            </div>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              {mode === "login" ? "Welcome back" : mode === "register" ? "Create your account" : "Continue as a guest"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              {mode === "guest"
                ? "Start a temporary study session with a display name."
                : mode === "register"
                  ? "Choose a username and a password of at least 14 characters."
                  : "Sign in with your username and password to continue learning."}
            </p>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1" aria-label="Choose sign-in method">
            {([
              ["login", "Sign in"],
              ["register", "Create account"],
              ["guest", "Guest"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => {
                  setMode(value);
                  setError(null);
                }}
                className={`rounded-md px-2 py-2 text-xs font-medium sm:text-sm ${mode === value ? "bg-white text-brand-700 shadow-sm" : "text-ink-soft hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            {mode === "guest" ? (
              <Input
                label="Your name"
                placeholder="e.g. Amina"
                autoComplete="given-name"
                autoFocus
                maxLength={60}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError(null);
                }}
                error={error ?? undefined}
              />
            ) : (
              <>
                <Input
                  label="Username"
                  placeholder="3–32 letters, numbers, . _ -"
                  autoComplete="username"
                  autoFocus
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9._-]{3,32}"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    if (error) setError(null);
                  }}
                  error={error ?? undefined}
                />
                <Input
                  label="Password"
                  type="password"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  required
                  minLength={14}
                  maxLength={128}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError(null);
                  }}
                  error={error ?? undefined}
                />
              </>
            )}
            <Button className="w-full" size="lg" loading={submitting} type="submit">
              {mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Continue as guest"}
              <span aria-hidden="true">→</span>
            </Button>
          </form>
          <p className="mt-5 text-center text-xs leading-5 text-ink-faint">
            {mode === "guest"
              ? "Guest sessions are temporary. Each guest session has a five-upload lifetime limit."
              : "Passwords are stored as salted hashes. Keep your password private; password reset is not available yet."}
          </p>
        </Card>
      </div>
    </div>
  );
}
