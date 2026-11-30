# Quizora

Quizora turns text-based study PDFs into practice quizzes. It is designed for learning and revision, not official examinations.

## Architecture

- **Client:** React 18, TypeScript, Vite, Tailwind CSS, and React Router. The client calls the REST API with same-origin `/api` requests in development. Learner and guest authentication use an `httpOnly` cookie rather than browser storage.
- **Theme:** Light/dark mode follows the system setting by default; a user toggle saves the preference locally and is available across public, learner, and admin screens.
- **Server:** Node.js, Express, and TypeScript. Routes delegate to controllers, services, Mongoose models, and shared middleware. Zod validates server configuration, API requests, and AI responses.
- **Database:** MongoDB via Mongoose. Learner accounts/guest sessions, uploaded-document metadata, quiz content, attempts, and Gemini quota counters are separate records linked by MongoDB references.
- **PDF/AI flow:** Phase 3 validates PDF uploads, extracts text in memory, and saves the extracted text and safe metadata for the owning guest. Original PDF bytes are not retained. Section headings are detected heuristically and versioned outlines are refreshed for existing documents when the library is next opened. Phase 4 sends selected document text to Gemini using a server-only API key; generated question JSON is validated before a quiz can be saved. Neither Gemini credentials nor admin credentials belong in the client.
- **Security boundary:** Learner/guest and admin sessions use separate secrets and protected server-side middleware. Session cookies are `httpOnly`; production uses `SameSite=None; Secure` for cross-site frontend/API hosting, and state-changing requests must have the configured frontend origin. Only a keyed HMAC of the learner token is stored for authentication. Learner and admin passwords are salted scrypt hashes.

## Folder structure

```text
client/
  src/
    components/       Shared layout and UI primitives
    context/          Cross-page providers (toast notifications)
    hooks/            Reusable client hooks
    lib/              Small shared client utilities
    pages/            Route-level views
    services/         API client
server/
  src/
    config/           Environment parsing and database connection
    controllers/      HTTP request/response handlers
    middleware/       Authentication, validation, and error handling
    models/           Mongoose schemas
    routes/           REST route registration
    services/         PDF, Gemini, and domain logic
    utils/            Shared server helpers
```

The client and server have independent TypeScript configurations and package manifests. Root scripts coordinate installation, type checking, and production builds.

## Data model

| Model | Important fields and relationships |
| --- | --- |
| `GuestUser` | Optional normalized username and scrypt password hash for accounts; display name, unique public session ID, keyed token HMAC, lifetime document upload count, last-active time, expiry, timestamps. Guest sessions remain supported. |
| `Admin` | Unique normalized username, password hash (not selected by default), last login, timestamps. |
| `UploadedDocument` | Guest reference, original filename, byte size, page count, extracted-text length, detected topic outline, processing status, timestamps. Extracted text is excluded from default queries. |
| `Quiz` | Guest and optional source-document references, source filename snapshot, question type, difficulty, requested count, per-question topic tags, practice/exam mode, optional focus topic, validated question array, optional retake reference, timestamps. |
| `QuizAttempt` | Guest and quiz references, start/deadline, saved answers, objective score, theory self-review rubric, combined score, timeout and submission times. A partial unique index prevents more than one submitted attempt for a guest and quiz; retakes are new quiz records. |
| `GeminiUsage` | Atomic shared project/day, project/minute, and learner/day request counters with TTL cleanup. |

Questions distinguish MCQ fields (four options, correct option index, explanation) from theory fields (suggested answer and marking guide). The current schemas are in `server/src/models/`.

## REST API plan

All routes are under `/api`. Learner/guest auth, dashboard, document processing, quiz generation/examination, history, analytics, and admin endpoints are implemented.

| Area | Method and path | Purpose |
| --- | --- | --- |
| Health | `GET /health` | API and MongoDB readiness |
| Guest auth | `POST /auth/guest` | Create guest session from a name and set the secure session cookie |
| Learner auth | `POST /auth/register` | Create account with username/password and sign in |
| Learner auth | `POST /auth/login` | Sign in with username/password |
| Guest auth | `GET /auth/session` | Validate guest cookie and return safe session details |
| Guest auth | `POST /auth/logout` | Clear the guest session cookie |
| Admin auth | `POST /admin/login` | Verify admin credentials and set an admin-only cookie |
| Admin auth | `GET /admin/session` | Validate admin cookie and return safe session details |
| Admin auth | `POST /admin/logout` | Clear the admin session |
| Documents | `POST /documents` | Accept one multipart `file`, validate/parse it, and persist extracted text plus safe metadata; five uploads maximum per learner for the lifetime of the account |
| Documents | `GET /documents` | List the authenticated guest's documents |
| Documents | `DELETE /documents/:documentId` | Delete an owned document |
| Quizzes | `POST /quizzes` | Generate and save questions from an owned document; accepts `mode` (`practice` or `exam`) and optional `focusTopic` |
| Quizzes | `GET /quizzes` | List the guest's quizzes, attempt status, and latest score |
| Quizzes | `GET /quizzes/:quizId` | Read quiz details; answer keys are only returned after submission |
| Quizzes | `POST /quizzes/:quizId/attempts` | Start or resume an attempt and establish its server-side timer |
| Quizzes | `PUT /quizzes/:quizId/attempts/:attemptId/answers` | Save in-progress answers |
| Quizzes | `POST /quizzes/:quizId/attempts/:attemptId/submit` | Submit once, enforce exam expiry, and automatically score objective answers |
| Quizzes | `PUT /quizzes/:quizId/attempts/:attemptId/review` | Save theory self-assessment against marking-guide points |
| Quizzes | `POST /quizzes/:quizId/retake` | Clone a completed quiz's questions/settings into a fresh attemptable quiz record |
| Analytics | `GET /analytics` | Return performance trends, weak topics, and topic-specific revision sources |
| Dashboard | `GET /dashboard` | Return quiz totals, overall average, and recent completed attempts |
| Admin | `GET /admin/stats` | Aggregate real user, document, quiz, and attempt counts |
| Admin auth | `POST /admin/login` | Verify provisioned admin credentials and set an admin-only cookie |
| Admin auth | `GET /admin/session` | Validate the admin cookie and return safe session details |
| Admin auth | `POST /admin/logout` | Clear the admin session cookie |
| Admin | `GET /admin/users` | Search and paginate learner accounts and guest sessions |
| Admin | `GET /admin/users/:userId` | View one learner or guest's activity |
| Admin | `GET /admin/quizzes` | Search and paginate quiz metadata |
| Admin | `DELETE /admin/quizzes/:quizId` | Delete a quiz record |
| Admin | `GET /admin/documents` | Search and paginate document metadata (not document contents) |
| Admin | `DELETE /admin/documents/:documentId` | Delete document metadata/content |

Admin routes require a separate signed, short-lived, `httpOnly` admin cookie; a learner cookie alone never grants access. Admin views return document and quiz metadata only, not extracted PDF text or quiz question/answer content. Deleting a quiz also removes its attempts; deleting a document removes its stored extracted text while existing quizzes retain their source filename snapshot. Deleting a learner document does not restore one of the five lifetime upload slots. For pre-existing guest records, the counter is initialized from documents still stored when first checked; historical documents already deleted before this feature cannot be counted retroactively.

Admin account provisioning is an explicit one-time operation. Set `ADMIN_USERNAME` and a unique `ADMIN_PASSWORD` of at least 14 characters in the server environment, then run `npm --prefix server run admin:provision`. Provisioning refuses to overwrite an existing username. Admin login is rate-limited independently. Learner accounts use usernames (3–32 letters, numbers, dots, underscores, or hyphens) and passwords of at least 14 characters; password recovery is not available until an email or other recovery method is configured. Guest sessions remain optional.

Gemini generation has shared MongoDB-backed request caps: by default, 10 requests per project per Pacific calendar day, one per learner per day, and two per minute across the project. Input is capped at 40,000 characters and output at 8,192 tokens per request. Admin analytics show current request usage. These app caps control request counts and bound request sizes, but cannot guarantee provider availability, exact token usage, or free-tier eligibility; check your active model/project limits in [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days) and set the environment values below to stay under them. Google applies quotas per project, they vary by model/account, and actual capacity is not guaranteed. A 500-account deployment does not mean 500 daily Gemini generations on a free tier.

## Environment

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env.local`. Keep local env files out of source control.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Server | Runtime mode |
| `PORT` | Server | Express listen port |
| `CLIENT_ORIGIN` | Server | Allowed browser origin for credentialed CORS |
| `MONGODB_URI` | Server | MongoDB connection string |
| `JWT_SECRET` | Server | Keyed guest-token hashing secret |
| `ADMIN_JWT_SECRET` | Server | Separate admin session signing secret |
| `GEMINI_API_KEY` | Server | Gemini API key; required for quiz generation |
| `GEMINI_MODEL` | Server | Gemini model identifier |
| `GEMINI_DAILY_REQUEST_LIMIT` | Server | Shared project-wide daily generation cap (default 10) |
| `GEMINI_USER_DAILY_LIMIT` | Server | Per-learner daily generation cap (default 1) |
| `GEMINI_REQUESTS_PER_MINUTE_LIMIT` | Server | Shared project-wide request rate cap (default 2) |
| `GEMINI_MAX_INPUT_CHARS` | Server | Maximum source text sent in one generation request (default 40,000) |
| `GEMINI_MAX_OUTPUT_TOKENS` | Server | Maximum generated output tokens per request (default 8,192) |
| `MAX_UPLOAD_MB` | Server | Maximum accepted PDF size (1–25 MB) |
| `VITE_MAX_UPLOAD_MB` | Client | Client-side upload size check; keep in sync with `MAX_UPLOAD_MB` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Admin provisioning command | Initial admin account provisioning only; never client-side |
| `VITE_API_URL` | Client | Optional API origin; leave empty for Vite's `/api` development proxy |

Generate fresh random values (at least 32 characters) for both JWT secrets. In production they must be different, and example/placeholder values are rejected. Set `NODE_ENV=production`, `CLIENT_ORIGIN` to the exact HTTPS frontend origin, and use HTTPS so secure cookies are enabled. Keep the JWT secrets stable between deployments so existing sessions remain valid. Cross-site hosting requires browsers to allow third-party cookies; for broad browser compatibility, use frontend and API custom domains under the same registrable domain or proxy `/api` through the frontend origin. Do not deploy the example values.

## Development

```powershell
npm run install:all
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env.local
npm run dev:server
# In a second terminal:
npm run dev:client
```

Configure a reachable MongoDB instance in `server/.env` before starting the API. Run `npm run typecheck` or `npm run build` at the root to validate both applications.

## Roadmap and implementation status

1. **Project setup, architecture, and UI design** — scaffold, shared UI primitives, toast/error/empty states, design-kit route, and project documentation. **Implemented.**
2. **Landing page, learner/guest login, and user dashboard** — landing page, username/password accounts, optional isolated guest sessions, session validation/logout, protected dashboard route, and data-backed quiz statistics/recent attempts. **Implemented.**
3. **PDF upload and document processing** — authenticated drag-and-drop/file-picker upload with progress, server-side size/type/signature checks, a five-upload lifetime cap per learner, PDF text extraction, heading-based topic outlines, document listing, and owner-only deletion. Scanned/no-text files are identified. **Implemented.**
4. **Gemini integration and generation** — owner-protected generation from extracted PDF text; validated MCQ, theory, and mixed sets with difficulty/count settings, saved quiz records, and a generation/review UI. **Implemented.**
5. **Quiz interface, submission, and results** — timed exam/practice modes, server-enforced deadlines, autosaved answers, question navigation, objective scoring, theory self-review, protected answer keys, result review, and retakes. **Implemented.**
6. **Results, performance, and smart revision** — quiz history, score trends, objective/theory analytics, weak-topic identification, and focused revision quiz links. **Implemented.**
7. **Admin authentication and dashboard** — implemented: provisioned scrypt-hashed admin accounts, rate-limited login, separate signed admin cookie sessions, protected user monitoring, document/quiz metadata management, platform analytics, and shared Gemini quota usage counters.
8. **Testing, security, and deployment preparation** — automated server unit tests include auth and quota-window coverage; server/client TypeScript checks and production builds pass. Production environment validation and secure-cookie settings are enforced. Deployment must still be performed by the operator against their chosen hosting provider and production database.

Set `GEMINI_API_KEY` in `server/.env` to enable generation. Before opening the service to users, check the project’s active model quotas in Google AI Studio and configure the `GEMINI_*` caps below those limits. The default allows at most 10 project-wide generations each Pacific day, regardless of having 500 registered learners. Generation attempts count against the app cap even if the provider returns an error. Exam mode uses two minutes per question; theory answers are self-reviewed against their generated marking guides.

## Production deployment checklist

1. Provision production MongoDB with backups and network access restricted to the API.
2. Set production secrets and configuration outside source control; use distinct random `JWT_SECRET` and `ADMIN_JWT_SECRET` values and a strong `ADMIN_PASSWORD`. Remove `ADMIN_PASSWORD` from the runtime environment after provisioning.
3. Configure HTTPS, the exact production `CLIENT_ORIGIN`, production MongoDB and Gemini credentials; provision the initial admin with the command above.
4. Build using `npm run build`, run `npm test` and `npm run typecheck`, then deploy the server and static client to your selected hosting provider.
5. Verify `/api/health`, learner/guest flows, admin sign-in and protected admin endpoints; confirm secure cookies, upload limits, Gemini quotas, and backups before opening public traffic.

No hosting provider, production database, or deployment credentials are configured in this repository, so the code is deployment-ready but has not been deployed to a live environment.
