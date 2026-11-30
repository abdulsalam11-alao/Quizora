import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/context/ToastContext";
import { getAdminSession, loginAdmin } from "@/services/admin";
import { ApiError } from "@/services/api";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    void getAdminSession()
      .then(() => {
        if (active) navigate("/admin", { replace: true });
      })
      .catch((error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 401) {
          if (active) toast("Could not check the admin session. Please try again.", "error");
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, [navigate, toast]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await loginAdmin(username, password);
      navigate("/admin", { replace: true });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not sign in.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) return <div className="min-h-screen bg-canvas" aria-label="Checking admin session" />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white">Q</span>
            Quizora
          </Link>
          <ThemeToggle />
        </div>
        <Card>
          <p className="text-sm font-medium text-brand-700">Platform management</p>
          <h1 className="mt-2 text-2xl font-semibold">Admin sign in</h1>
          <p className="mt-2 text-sm leading-6 text-ink-soft">Use your provisioned platform administrator account.</p>
          <form className="mt-6 space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <Input label="Username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={100} />
            <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={1024} />
            <Button className="w-full" type="submit" loading={submitting}>Sign in securely</Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
