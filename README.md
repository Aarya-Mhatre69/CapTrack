<div align="center">

<img src="https://img.shields.io/badge/CapTrack-Capstone%20Project%20Monitor-2250E0?style=for-the-badge&logo=checkmarx&logoColor=white" alt="CapTrack" />

<br /><br />

[![MongoDB](https://img.shields.io/badge/MongoDB-8.x-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://mongodb.com)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

<br />

**CapTrack** is open-source capstone project tracking for colleges: team registration, two-step approval, milestones, versioned submissions, a signed weekly logbook and rubric-based marks, in one record.

Built for Fr. CRIT, Department of Computer Engineering. Other colleges are welcome to run it.

</div>

---

## What each role gets

### Student team
- Registration with a leader and up to four members. A roll number can be on only one live team.
- A rejected team can correct its details and resubmit.
- "Up next" card, deadline calendar, progress ring and logbook streak.
- Task board with drag-and-drop ordering, due dates and assignees (also usable from a keyboard or phone).
- Drag-and-drop PDF submissions, versioned per milestone, with late uploads marked.
- **Weekly logbook** that the mentor signs or returns.
- Published marks, feedback history, discussion on each submission and a printable interaction sheet.

### Mentor
- Approve or reject team requests, within a team limit set by the coordinator.
- Review queue. Approving a submission approves its milestone, and "Request changes" reopens it for a new version.
- Sign weekly logbooks.
- Mark each student against the review rubric: save drafts, then publish.
- A full record for each team: submissions, milestones, logbook, task board, marks and members.

### Coordinator
- Cockpit: weekly activity, milestone and team breakdowns, mentor load and a **teams that need attention** list.
- Activate, reject, revoke and search teams, and see every team's work.
- **Drag-and-drop mentor allocation board.**
- Approve, limit or disable mentor accounts, and reset team or mentor passwords.
- Milestones, announcements, programme phase, review rubrics and a searchable audit log.
- Excel report with Teams, Milestones, Marks (one row per student) and Logbook sheets.

Everyone gets in-app notifications, a `Ctrl/⌘ + K` page jumper and password change.

## Workflow

```
Team registers ──► PENDING ──mentor approves──► MENTOR_APPROVED ──coordinator activates──► ACTIVE

PENDING or MENTOR_APPROVED ──rejected──► REJECTED ──team resubmits──► PENDING
ACTIVE ──coordinator revokes──► PENDING

Milestone:  PENDING ──upload──► SUBMITTED ──approve──► APPROVED
                                    └──request changes──► REJECTED ──upload──► SUBMITTED
```

Deadlines run to 11:59 pm IST on the due date. Uploads after that are accepted and marked **Late**.

---

## Getting started

You need Node.js 18+ and MongoDB 6+ (local or Atlas).

```bash
git clone https://github.com/Aarya-Mhatre69/CapTrack.git
cd CapTrack

# API
cd backend
npm install
cp .env.example .env      # then fill it in
npm run dev               # http://localhost:5000

# Web app, in a second terminal
cd frontend
npm install
cp .env.example .env
npm start                 # http://localhost:3000
```

### Demo data

```bash
cd backend
npm run seed
```

> **Seeding erases the database.** It refuses to run when `NODE_ENV=production` or when `MONGODB_URI` is not local.

| Role | Sign in |
|---|---|
| Coordinator | `smitha.dange@capstone.edu` / `password123` |
| Mentors | `chetana@capstone.edu`, `nupur@capstone.edu` / `password123` |
| Teams | `2026001` / `Pass1234`, `2026002` / `Pass5678` |

These passwords are public. **Never use them on a real deployment.** To show one-click demo buttons during local development, add `REACT_APP_DEMO=true` to `frontend/.env`.

### Tests

The lifecycle test runs the whole workflow against a throwaway **local** database, which it erases.

```bash
cd backend
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/captrack_test npm test
```

---

## Configuration (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Random string, 32+ characters (enforced in production) |
| `INSTITUTION_MASTER_KEY` | for coordinators | Needed to create a coordinator account |
| `FRONTEND_URL` | yes | Allowed CORS origin |
| `JWT_EXPIRES_IN` | no | Default `7d` |
| `PORT`, `NODE_ENV` | no | Default `5000`, development |
| `UPLOAD_DIR` | production | Folder on a **persistent** disk for uploaded PDFs |
| `INSTITUTION_NAME` | no | Printed on the interaction sheet (default `Fr. CRIT`) |
| `TRUST_PROXY` | no | Number of reverse proxies in front (default 1 in production) |
| `RATE_LIMIT_PER_IP` | no | Requests per address per 15 minutes (default 20000) |

The frontend needs only `REACT_APP_API_URL`.

## Before using it for real

- [ ] Set a fresh `JWT_SECRET` and `INSTITUTION_MASTER_KEY`.
- [ ] Do not seed the live database. If it was ever seeded, change or disable every demo account.
- [ ] Put `UPLOAD_DIR` on a persistent disk. **Many free hosting tiers wipe local files on every deploy.**
- [ ] Schedule backups of both MongoDB and the upload folder.
- [ ] Serve only over HTTPS.

---

## Security

| Area | How it works |
|---|---|
| Sessions | The JWT proves identity. Role, status and revocation are re-read from the database on every request. Changing or resetting a password ends other sessions. |
| Staff accounts | New mentors cannot sign in until a coordinator approves them. Coordinators need the master key. |
| Authorisation | One function decides who may see a team's records. |
| Files | PDF only (extension, MIME type and file signature), random disk names, no public folder. Downloads require access to the team. |
| Input | Joi validation on JSON request bodies, `express-mongo-sanitize`, and React's output escaping. The upload form's fields are checked in its handler. |
| Abuse | Per-session and per-address rate limits. Failed sign-ins are limited per account and address, so one person cannot lock out a shared college network. |
| Headers | `helmet`, including a Content Security Policy |
| Record keeping | Reviews are append-only, signed logbook weeks and published marks are locked, and milestones with work cannot be deleted. Approvals, reviews, marks and administrative changes are written to the audit log. Comments and task-board edits are not. |

Please report security problems privately to the maintainers, not in a public issue.

## Layout

```
backend/
  src/index.js        app setup, limits, static build
  src/routes/         auth, shared, student, mentor, coordinator, reports
  src/utils/          access rules, dates (IST), analytics, PDF layout, notifications
  src/models/         Mongoose schemas
  test/               lifecycle test
frontend/src/
  components/         shell, UI kit, task board, work records, team view
  pages/              one dashboard per role
```

## API

All routes are under `/api`. Everything except `/health`, `/auth/*` needs `Authorization: Bearer <token>`.

| Prefix | Routes |
|---|---|
| `/auth` | `POST login/team`, `login/user`, `register/team`, `register/mentor`, `register/coordinator`; `GET mentors` |
| shared | `GET me`, `announcements`, `phase`, `rubrics`, `notifications`, `teams/:id`, `teams/:id/kanban`, `submissions/:id/files/:index`; `PUT me/password`; `POST notifications/read`; `GET`/`POST submissions/:id/comments` |
| `/student` | `PUT registration`, `project`, `logbook`, `kanban/reorder`, `kanban/:id`; `GET workspace`, `kanban`; `POST submissions`, `kanban`; `DELETE kanban/:id` |
| `/mentor` | `GET pending-teams`, `capacity`, `teams`; `POST approve-team/:id`, `reject-team/:id`, `reviews`, `logbook/:id/sign`; `PUT evaluations` |
| `/coordinator` | `GET overview`, `teams`, `pending-teams`, `mentors`, `milestones`, `evaluations`, `audit-log`; `POST teams/:id/{activate,reject,revoke,force-assign,reset-password}`, `mentors/:id/reset-password`, `evaluations/:id/reopen`; `PUT mentors/:id`, `phase`; create, update and delete for milestones and rubrics; create and delete for announcements |
| `/reports` | `GET pdf/me`, `pdf/:teamId`, `excel` |

## Roadmap: good first contributions

- Individual student logins inside a team (today a team shares one)
- Email notifications and self-service password recovery
- Roll-number verification against the college roster
- Review and viva slot scheduling
- Panel marking with several evaluators per team
- Academic-year archiving
- Object storage for uploads, and pagination for large cohorts

## License

MIT © 2026 Fr. Conceicao Rodrigues Institute of Technology, Department of Computer Engineering. See [LICENSE](LICENSE).
