import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { useToast } from "@/context/ToastContext";
import {
  AdminDocument,
  AdminPagination,
  AdminQuiz,
  AdminStats,
  AdminUser,
  deleteAdminDocument,
  deleteAdminQuiz,
  getAdminDocuments,
  getAdminQuizzes,
  getAdminSession,
  getAdminStats,
  getAdminUser,
  getAdminUsers,
  logoutAdmin,
} from "@/services/admin";
import { ApiError } from "@/services/api";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

type Tab = "users" | "documents" | "quizzes";
type UserDetail = Awaited<ReturnType<typeof getAdminUser>>;

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [adminName, setAdminName] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("users");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<AdminPagination | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState<{
    kind: "document" | "quiz";
    id: string;
    label: string;
  } | null>(null);

  const loadStats = useCallback(async () => {
    setStatsError(null);
    try {
      setStats((await getAdminStats()).stats);
    } catch (error) {
      setStatsError(error instanceof Error ? error.message : "Could not load platform statistics.");
    }
  }, []);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      if (tab === "users") {
        const result = await getAdminUsers(page, query);
        setUsers(result.users);
        setPagination(result.pagination);
      } else if (tab === "documents") {
        const result = await getAdminDocuments(page, query);
        setDocuments(result.documents);
        setPagination(result.pagination);
      } else {
        const result = await getAdminQuizzes(page, query);
        setQuizzes(result.quizzes);
        setPagination(result.pagination);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        navigate("/admin/login", { replace: true });
        return;
      }
      setListError(error instanceof Error ? error.message : "Could not load platform records.");
    } finally {
      setListLoading(false);
    }
  }, [navigate, page, query, tab]);

  useEffect(() => {
    let active = true;
    void getAdminSession()
      .then(({ admin }) => {
        if (!active) return;
        setAdminName(admin.username);
        setAuthenticated(true);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          navigate("/admin/login", { replace: true });
        } else if (active) {
          setListError(error instanceof Error ? error.message : "Could not verify admin session.");
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (!authenticated) return;
    void loadStats();
  }, [authenticated, loadStats]);

  useEffect(() => {
    if (authenticated) void loadList();
  }, [authenticated, loadList]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await logoutAdmin();
      navigate("/admin/login", { replace: true });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not sign out.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(kind: "document" | "quiz", id: string) {
    setBusy(true);
    try {
      if (kind === "document") await deleteAdminDocument(id);
      else await deleteAdminQuiz(id);
      setPendingDeletion(null);
      toast(`${kind === "document" ? "Document" : "Quiz"} deleted.`, "success");
      await Promise.all([loadList(), loadStats()]);
    } catch (error) {
      toast(error instanceof Error ? error.message : `Could not delete ${kind}.`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function showUser(userId: string) {
    setDetail(null);
    try {
      setDetail(await getAdminUser(userId));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not load user activity.", "error");
    }
  }

  function changeTab(next: Tab) {
    setTab(next);
    setPage(1);
    setSearch("");
    setQuery("");
    setDetail(null);
  }

  if (checking) {
    return <main className="mx-auto max-w-6xl space-y-4 px-4 py-10" aria-label="Loading admin dashboard"><Skeleton className="h-16" /><Skeleton className="h-36" /><Skeleton className="h-64" /></main>;
  }
  if (!authenticated) {
    return <main className="mx-auto max-w-xl px-4 py-12"><Card><p role="alert" className="text-sm text-red-700">{listError ?? "Verifying administrator access…"}</p><Link className="mt-4 inline-block text-sm font-medium text-brand-700" to="/admin/login">Return to admin sign in</Link></Card></main>;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 py-2">
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex items-center gap-2 font-semibold"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white">Q</span>Quizora</Link>
            <span className="hidden text-sm text-ink-faint sm:inline">Platform admin</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden text-sm text-ink-soft sm:inline">{adminName}</span>
            <Button variant="ghost" size="sm" loading={busy} onClick={() => void handleSignOut()}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:py-11">
        <section>
          <p className="text-sm font-medium text-brand-700">Platform management</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Admin dashboard</h1>
          <p className="mt-2 text-sm text-ink-soft">Monitor learner and guest activity, manage documents and quizzes, and track Gemini caps. Private study content is not displayed.</p>
        </section>

        {statsError ? (
          <Card><p role="alert" className="text-sm text-red-700">{statsError}</p><Button className="mt-3" size="sm" variant="secondary" onClick={() => void loadStats()}>Retry statistics</Button></Card>
        ) : stats ? (
          <section aria-label="Platform statistics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Learners and guests" value={stats.totalUsers} hint={`${stats.activeUsers} active in the last 30 days`} />
            <StatCard label="Documents" value={stats.totalDocuments} />
            <StatCard label="Quizzes" value={stats.totalQuizzes} />
            <StatCard label="Quiz attempts" value={stats.totalAttempts} hint={`${stats.completedAttempts} completed`} />
            <StatCard label="Average score" value={stats.averageScore === null ? "—" : `${Math.round(stats.averageScore)}%`} hint="Across completed scored attempts" />
            <StatCard
              label="Gemini requests today"
              value={`${stats.geminiUsage.dailyUsed} / ${stats.geminiUsage.dailyLimit}`}
              hint={`${stats.geminiUsage.dailyRemaining} remaining · resets ${stats.geminiUsage.resetsAt}`}
            />
            <StatCard
              label="Gemini request rate"
              value={`${stats.geminiUsage.requestsThisMinute} / ${stats.geminiUsage.requestsPerMinuteLimit} per minute`}
              hint={`${stats.geminiUsage.userDailyLimit} per learner per day · ${stats.geminiUsage.model}`}
            />
          </section>
        ) : <Skeleton className="h-36" />}

        <section>
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Manage platform records">
            {(["users", "documents", "quizzes"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                onClick={() => changeTab(item)}
                className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${tab === item ? "bg-brand-600 text-white" : "bg-white text-ink-soft shadow-card hover:bg-slate-50"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <Card className="p-0">
            <div className="flex flex-col justify-between gap-4 border-b border-line p-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-lg font-semibold capitalize">Manage {tab}</h2>
                <p className="mt-1 text-sm text-ink-soft">
                  {tab === "users" ? "Learner and guest activity and usage totals." : tab === "documents" ? "Uploaded document metadata only." : "Quiz metadata and attempt totals; question content is hidden."}
                </p>
              </div>
              <form className="flex w-full gap-2 sm:max-w-md" onSubmit={(event) => void handleSearch(event)}>
                <Input label={tab === "users" ? "Search by learner/guest name" : `Search ${tab}`} className="h-10" value={search} onChange={(event) => setSearch(event.target.value)} />
                <Button type="submit" variant="secondary" className="mt-auto">Search</Button>
              </form>
            </div>

            {listLoading ? <div className="space-y-3 p-4"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div> : listError ? (
              <div className="p-5"><p role="alert" className="text-sm text-red-700">{listError}</p><Button className="mt-3" size="sm" variant="secondary" onClick={() => void loadList()}>Retry</Button></div>
            ) : (
              <div className="overflow-x-auto">
                {tab === "users" && (
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-ink-faint"><tr><th className="px-4 py-3">Learner / guest</th><th className="px-4 py-3">Last active</th><th className="px-4 py-3">Documents</th><th className="px-4 py-3">Quizzes</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Activity</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {users.map((user) => <tr key={user.id} className="hover:bg-slate-50/70"><td className="px-4 py-3"><button className="font-medium text-brand-700 hover:underline" onClick={() => void showUser(user.id)}>{user.name}</button><p className="mt-1 text-xs text-ink-faint">{user.sessionId}</p></td><td className="px-4 py-3 text-ink-soft">{formatDate(user.lastActiveAt)}</td><td className="px-4 py-3">{user.documentCount}</td><td className="px-4 py-3">{user.quizCount}</td><td className="px-4 py-3">{user.attemptCount}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs ${new Date(user.expiresAt) > new Date() ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-ink-faint"}`}>{new Date(user.expiresAt) > new Date() ? "Session active" : "Expired"}</span></td></tr>)}
                      {users.length === 0 && <tr><td className="px-4 py-8 text-center text-ink-faint" colSpan={6}>No learners or guests found.</td></tr>}
                    </tbody>
                  </table>
                )}
                {tab === "documents" && (
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-ink-faint"><tr><th className="px-4 py-3">Document</th><th className="px-4 py-3">Guest</th><th className="px-4 py-3">Size / pages</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Uploaded</th><th className="px-4 py-3">Manage</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {documents.map((document) => <tr key={document.id}><td className="max-w-64 truncate px-4 py-3 font-medium" title={document.originalName}>{document.originalName}</td><td className="px-4 py-3">{document.ownerName}</td><td className="px-4 py-3 text-ink-soft">{formatBytes(document.sizeBytes)} · {document.pageCount} pages</td><td className="px-4 py-3 capitalize">{document.status.replace("_", " ")}</td><td className="px-4 py-3 text-ink-soft">{formatDate(document.createdAt)}</td><td className="px-4 py-3"><Button size="sm" variant="danger" disabled={busy} onClick={() => setPendingDeletion({ kind: "document", id: document.id, label: document.originalName })}>Delete</Button></td></tr>)}
                      {documents.length === 0 && <tr><td className="px-4 py-8 text-center text-ink-faint" colSpan={6}>No documents found.</td></tr>}
                    </tbody>
                  </table>
                )}
                {tab === "quizzes" && (
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-ink-faint"><tr><th className="px-4 py-3">Source document</th><th className="px-4 py-3">Guest</th><th className="px-4 py-3">Questions</th><th className="px-4 py-3">Mode / level</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Manage</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {quizzes.map((quiz) => <tr key={quiz.id}><td className="max-w-52 truncate px-4 py-3 font-medium" title={quiz.documentName}>{quiz.documentName}</td><td className="px-4 py-3">{quiz.ownerName}</td><td className="px-4 py-3">{quiz.questionCount} · {quiz.questionType}</td><td className="px-4 py-3 capitalize text-ink-soft">{quiz.mode} · {quiz.difficulty}</td><td className="px-4 py-3">{quiz.completed}/{quiz.attempts} completed</td><td className="px-4 py-3 text-ink-soft">{formatDate(quiz.createdAt)}</td><td className="px-4 py-3"><Button size="sm" variant="danger" disabled={busy} onClick={() => setPendingDeletion({ kind: "quiz", id: quiz.id, label: quiz.documentName })}>Delete</Button></td></tr>)}
                      {quizzes.length === 0 && <tr><td className="px-4 py-8 text-center text-ink-faint" colSpan={7}>No quizzes found.</td></tr>}
                    </tbody>
                  </table>
                )}
              </div>
            )}
            {pagination && pagination.pages > 1 && (
              <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-ink-soft">
                <span>Page {pagination.page} of {pagination.pages} · {pagination.total} records</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={page <= 1 || listLoading} onClick={() => setPage((value) => value - 1)}>Previous</Button>
                  <Button size="sm" variant="secondary" disabled={page >= pagination.pages || listLoading} onClick={() => setPage((value) => value + 1)}>Next</Button>
                </div>
              </div>
            )}
          </Card>
        </section>

        {detail && (
          <section aria-labelledby="guest-detail-heading">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-brand-700">Learner / guest activity</p>
                  <h2 id="guest-detail-heading" className="mt-1 text-xl font-semibold">{detail.user.name}</h2>
                  <p className="mt-1 break-all text-xs text-ink-faint">Session {detail.user.sessionId} · Joined {formatDate(detail.user.createdAt)} · Last active {formatDate(detail.user.lastActiveAt)}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>Close</Button>
              </div>
              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <div><h3 className="font-semibold">Documents ({detail.documents.length})</h3>{detail.documents.length ? <ul className="mt-2 divide-y divide-line text-sm">{detail.documents.map((document) => <li key={document.id} className="py-2"><span className="font-medium">{document.originalName}</span><span className="ml-2 text-xs text-ink-faint">{formatBytes(document.sizeBytes)} · {document.status}</span></li>)}</ul> : <p className="mt-2 text-sm text-ink-faint">No documents uploaded.</p>}</div>
                <div><h3 className="font-semibold">Quizzes ({detail.quizzes.length})</h3>{detail.quizzes.length ? <ul className="mt-2 divide-y divide-line text-sm">{detail.quizzes.map((quiz) => <li key={quiz.id} className="py-2"><span className="font-medium">{quiz.documentName}</span><span className="ml-2 text-xs text-ink-faint">{quiz.questionCount} questions · {quiz.mode} · {formatDate(quiz.createdAt)}</span></li>)}</ul> : <p className="mt-2 text-sm text-ink-faint">No quizzes generated.</p>}</div>
              </div>
            </Card>
          </section>
        )}
      </main>
      <ConfirmationDialog
        open={pendingDeletion !== null}
        title={`Delete ${pendingDeletion?.kind ?? "record"}?`}
        description={pendingDeletion ? `Permanently delete "${pendingDeletion.label}"? This cannot be undone.` : ""}
        confirmLabel="Delete permanently"
        destructive
        pending={busy}
        onConfirm={() => {
          if (pendingDeletion) void handleDelete(pendingDeletion.kind, pendingDeletion.id);
        }}
        onCancel={() => setPendingDeletion(null)}
      />
    </div>
  );
}
