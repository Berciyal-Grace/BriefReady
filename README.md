# BriefReady

BriefReady turns vague client requests into structured, evidence-based project briefs. It separates what the client actually said (Confirmed) from what is still open (Unclear and Missing), and records each client decision with its history.

**Principle:** an AI or rule-based suggestion is never treated as a confirmed client requirement without supporting evidence in the client's own words, or explicit client confirmation.

Live demo: https://brief-ready-xi.vercel.app
Source: https://github.com/Berciyal-Grace/BriefReady

## Features

- **Two workspaces:** a separate Admin workspace and Client workspace, with sign-in checked against the account's role.
- **Project creation:** the Admin creates a project from a client request and assigns it to a registered client by email. Only confirmed client emails can be assigned.
- **Requirement analysis:** requirements are grouped as Confirmed, Unclear or Missing. Each one shows the exact phrase from the request that supports it. If the phrase cannot be matched to the original wording, the item is downgraded to Unclear.
- **Technical considerations:** review points such as hosting, data and integrations, each with a status. These are never treated as confirmed scope.
- **Clarification questions and client responses:** the Client answers questions for their assigned projects, and answers are saved and visible to the Admin.
- **Requirement decisions and history:** the Admin approves or rejects a requirement using the client's answer. Every decision is stored with the previous and new status, the client's answer, who decided and when. History is append-only.
- **Final project brief:** shows the overview, original request, confirmed and unresolved requirements, clarification summary, technical considerations, proposed deliverables and notes. A readiness warning lists unresolved items before final review.
- **PDF export:** the Download PDF button opens the browser's print dialog, where you choose Save as PDF. Drafts can be exported; unresolved items remain marked.
- **Read-only judge view:** a "Try the read-only admin view" button creates a temporary guest session that can view one demonstration project. It cannot create, edit or save anything.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, JavaScript, CSS |
| Authentication | Supabase Auth (email and password, email confirmation, anonymous sessions for the judge view) |
| Database | Supabase PostgreSQL |
| Access control | Supabase Row Level Security (RLS) |
| Deployment | Vercel |
| Source control | Git and GitHub |

## Architecture

- `src/App.jsx`: sign-in, role routing, the Admin workspace (`WorkspaceApp`), the Client workspace (`ClientWorkspace`), requirement analysis (`analyseRequest`), the brief and the decision history.
- `src/App.css`: all styling, including the print layout for the brief.
- `src/supabase.js`: creates the Supabase client from environment variables.
- `src/assets/`: the landing photo.

Requirement analysis is a rule-based heuristic running in the browser. It does not call an external AI service. The evidence check compares each phrase with the original request.

### Database tables

- `profiles`: one row per user, with `role` set to `client`, `admin` or `demo_admin`. New sign-ups always start as `client`.
- `projects`: project name, client, original request, and JSON fields for requirements, questions, technical considerations, deliverables and notes.
- `client_responses`: one row per client answer, linked to a project and question.
- `demo_admin_projects`: links the temporary judge session to the single demonstration project.
- `requirement_decisions`: the append-only decision history.

Row Level Security is enabled on every table. Clients see only their own projects and responses. Admins see all projects. The judge session sees only the demonstration project.

## Setup

### Requirements

- Node.js 20 or later, and npm
- A Supabase project (free tier is enough)

### 1. Clone and install

```bash
git clone https://github.com/Berciyal-Grace/BriefReady.git
cd BriefReady
npm install
```

### 2. Environment variables

Create a file named `.env` in the project root. Do not commit it; `.gitignore` already excludes it.

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Use the project URL and the publishable (anon) key from **Supabase → Project Settings → API**. Never put a service role or secret key in the front end.

### 3. Supabase configuration

In the Supabase dashboard:

1. **Authentication → Sign In / Providers → Email:** keep **Confirm email** on.
2. **Authentication → Sign In / Providers:** turn on **Allow new users to sign up** if clients should register themselves.
3. Turn on **Allow anonymous sign-ins** only if you want the "Try the read-only admin view" button to work.
4. Create the tables and policies listed under *Database tables* above, with RLS enabled. The `profiles` role column must accept `admin`, `client` and `demo_admin`.
5. Create the first admin: sign up an account, then in the SQL editor set its `profiles.role` to `admin`.
6. For the judge view, create one demonstration client and one demonstration project, then link the guest function to that project.

> Note: the SQL used to create these tables, policies and functions was applied in the Supabase SQL editor during development. A complete `supabase/setup.sql` file should be exported and added before final submission so that others can recreate the database.

### 4. Run locally

```bash
npm run dev
```

Open the address shown in the terminal (usually http://localhost:5173).

### 5. Build

```bash
npm run build
npm run preview
```

## Deployment

The app is deployed on Vercel from the `main` branch.

1. Import the GitHub repository in Vercel.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Project Settings → Environment Variables**.
3. Deploy. Each push to `main` redeploys automatically.

## Testing

The following were run manually on the local build and on the deployed site:

- Admin and Client sign-in open their own workspaces; a Client account cannot open the Admin workspace.
- A project assigned to the demonstration client appears in that client's list, and saved answers reappear after refresh.
- The Admin sees client responses and the Final Project Brief shows them.
- Additional notes and the deliverables checklist persist after refresh.
- The judge view lists only the demonstration project, blocks new projects, and does not save edits.
- Requirement evidence is checked against the original request, and unmatched "Confirmed" items are downgraded.
- Approving or rejecting a requirement records a history entry, which remains after refresh.
- The brief readiness warning lists unresolved requirements and unanswered questions, and the PDF export prints only the brief.

Not yet covered by a formal test suite. Automated tests are listed on the roadmap.

## Known limitations

- Requirement analysis is heuristic. It can miss context or misclassify vague wording. It does not replace the developer's judgement or the client's confirmation.
- The shared judge demonstration accounts can be overwritten if several people edit the same client answers at once.
- The PDF uses the browser's print function, so the layout depends on the browser.
- Supabase's free email service has sending limits.

## Roadmap

- Automated tests for evidence matching, status changes and access rules.
- Export the full database setup as a SQL file.
- Improve the analysis with a reviewed rule set and, optionally, an AI service with server-side validation.
- Per-person judge accounts with automatic clean-up of temporary sessions.
- Multi-language support and user accounts with saved project history.