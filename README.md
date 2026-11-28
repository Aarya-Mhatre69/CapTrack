<div align="center">

<img src="docs/media/banner.svg" alt="CapTrack: every capstone, on track" width="100%" />

<br /><br />

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://mongodb.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-2250E0?style=for-the-badge)](LICENSE)

**Open-source capstone project tracking for colleges.**<br />
One shared record for students, mentors and coordinators, from team registration to the final review.

[**▶ Watch the video**](docs/media/captrack-demo.mp4) &nbsp;·&nbsp; [**Quick start**](#-quick-start) &nbsp;·&nbsp; [**Features**](#-features) &nbsp;·&nbsp; [**Deploy**](#-deploy) &nbsp;·&nbsp; [**Creator**](#-creator)

</div>

---

## 🎬 See it in 42 seconds

<div align="center">

<a href="docs/media/captrack-demo.mp4"><img src="docs/media/preview.gif" alt="Animated preview: student overview, task board, mentor reviews, coordinator cockpit and mentor allocation" width="85%" /></a>

[**Play the full video with sound, including the run steps**](docs/media/captrack-demo.mp4)

</div>

## 🌐 Live demo

| | |
|---|---|
| 🎬 **Video demo** | [Watch the 42-second walkthrough](docs/media/captrack-demo.mp4) |
| 🔗 **Live website** | Deployment pending. See [Deploy on Vercel](#option-b-vercel-public-demo). |
| 🔑 **Demo logins** | Password `Demo@1234`: student team `2026001`, mentor `mentor@demo.edu`, coordinator `coordinator@demo.edu` |

The logins work on a demo installation that has the [demo data](#4-load-the-demo-data).

---

## 📸 Screens

| | |
|:---:|:---:|
| <img src="docs/screenshots/student-home.jpg" alt="Student overview with next action, progress ring and deadlines" /><br />**Student overview** | <img src="docs/screenshots/cockpit.jpg" alt="Coordinator cockpit with weekly activity and milestone breakdown" /><br />**Coordinator cockpit** |
| <img src="docs/screenshots/student-board.jpg" alt="Student task board with four columns" /><br />**Drag-and-drop task board** | <img src="docs/screenshots/allocation.jpg" alt="Mentor allocation board with one column per mentor" /><br />**Mentor allocation board** |
| <img src="docs/screenshots/mentor-reviews.jpg" alt="Mentor review queue" /><br />**Mentor review queue** | <img src="docs/screenshots/login.jpg" alt="Sign-in page with quick demo logins" /><br />**Sign in** |

<details>
<summary><b>More screens</b></summary>
<br />

| | |
|:---:|:---:|
| <img src="docs/screenshots/student-logbook.jpg" alt="Weekly logbook" /><br />**Weekly logbook** | <img src="docs/screenshots/mentor-marks.jpg" alt="Rubric marking sheet" /><br />**Rubric marking** |
| <img src="docs/screenshots/mentor-home.jpg" alt="Mentor overview" /><br />**Mentor overview** | <img src="docs/screenshots/teams.jpg" alt="All teams table" /><br />**All teams** |

</details>

---

## ✨ Features

| 🎓 Student teams | 🧑‍🏫 Mentors | 🏛️ Coordinators |
|---|---|---|
| "Up next" card with the one thing to do now | One queue for requests, reviews and logbooks | Cockpit with activity, status breakdowns and mentor load |
| Deadline calendar, progress ring, logbook streak | Approve a submission or request changes | "Teams that need attention" list |
| Drag-and-drop task board with owners and due dates | Sign or return weekly logbooks | Drag-and-drop mentor allocation board |
| Versioned PDF submissions with late marking | Grade each student against a rubric | Activate, reject, revoke and search teams |
| **Weekly logbook** signed by the mentor | Save drafts, then publish marks | Approve, limit and disable mentor accounts |
| Printable interaction sheet (PDF) | Full record of every supervised team | Milestones, rubrics, announcements, programme phase |
| Resubmit a rejected registration | Team limit set by the coordinator | Excel report and searchable audit log |

**For everyone:** in-app notifications, a `Ctrl / ⌘ + K` page jumper, password change, submission discussions and a phone-friendly layout.

## 🔁 How a project flows

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending: team registers
    Pending --> MentorApproved: mentor accepts
    MentorApproved --> Active: coordinator activates
    Pending --> Rejected: rejected
    MentorApproved --> Rejected: rejected
    Rejected --> Pending: team resubmits
    Active --> Pending: coordinator revokes
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> ToDo: milestone set
    ToDo --> InReview: team uploads
    InReview --> Approved: mentor approves
    InReview --> ChangesRequested: mentor asks for changes
    ChangesRequested --> InReview: new version
```

Deadlines run to **11:59 pm IST**. Uploads after that are accepted and marked **Late**.

---

## 🚀 Quick start

About five commands from nothing to a running demo with **21 fictional teams**.

### 0. What you need

| Tool | Version | Check |
|---|---|---|
| [Node.js](https://nodejs.org) | 18 or newer | `node -v` |
| [Git](https://git-scm.com) | any recent | `git --version` |
| MongoDB | 6 or newer, through [Docker](https://www.docker.com) **or** [Community Server](https://www.mongodb.com/try/download/community) | `docker -v` or `mongod --version` |

Keep a few GB of disk space free.

### 1. Clone and install

```bash
git clone https://github.com/Aarya-Mhatre69/CapTrack.git
cd CapTrack
npm run install:all
```

### 2. Start MongoDB

**With Docker** (start Docker Desktop first):

```bash
docker run -d --name captrack-mongo -p 27017:27017 mongo:7
```

Next time, `docker start captrack-mongo` is enough.

**Without Docker:** install MongoDB Community Server. On Windows it normally runs as a service on port 27017.

### 3. Create the config files

```bash
npm run setup
```

This creates `backend/.env` (local database and freshly generated secrets) and `frontend/.env` (with demo login buttons). **It never overwrites a file you already have.**

> Already have a `backend/.env` that points to Atlas or a real database? Setup keeps it. Change `MONGODB_URI` to `mongodb://127.0.0.1:27017/captrack` before seeding.

### 4. Load the demo data

```bash
npm run seed
```

> ⚠️ **Seeding erases the database it points to.** It refuses a remote database by default, and refuses to run when `NODE_ENV=production`.

### 5. Start the app

```bash
npm run dev
```

Open **http://localhost:3000** and click a **Quick demo login** button. The API runs on http://localhost:5000.

<details>
<summary><b>Prefer two terminals?</b></summary>

```bash
npm run dev:backend     # terminal 1
npm run dev:frontend    # terminal 2
```

</details>

### 🔑 Demo accounts

Every account uses the password **`Demo@1234`**.

| Role | Sign in with | Name |
|---|---|---|
| Student team | `2026001` | Aarav Patel (leader) |
| Student team | `2026002` | Ananya Reddy (leader) |
| Mentor | `mentor@demo.edu` | Prof. Rajesh Iyer |
| Mentor | `mentor2@demo.edu` | Prof. Anjali Deshmukh |
| Coordinator | `coordinator@demo.edu` | Dr. Priya Sharma |

All names and records are made up. This password is public: **never use these accounts on a real installation.**

The demo includes teams in every stage, versioned PDF submissions, review feedback, discussion threads, weekly logbooks, task boards, two review rubrics with marks, announcements, notifications, mentors waiting for approval and an audit trail.

### 🧯 Troubleshooting

| You see | Cause and fix |
|---|---|
| `ERR_CONNECTION_REFUSED` on port 5000 | The API is not running. Read the backend terminal. |
| `Could not connect to any servers in your MongoDB Atlas cluster` | Add your current IP under Atlas **Network Access**, and check the cluster is not paused. |
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running. Start Docker Desktop and the container, or the MongoDB service. |
| `Refusing to seed: MONGODB_URI is not a local database` | Your config points to a remote database. This is a safety check: point `MONGODB_URI` to your local one. **Do not force it on real data.** |
| `available disk space ... is less than required minimum` | MongoDB needs about 500 MB free on the drive holding its data. Free some space. |
| `EADDRINUSE` | Something else is using port 3000 or 5000. Close it. |
| No demo login buttons | Add `REACT_APP_DEMO=true` to `frontend/.env` and restart the frontend. |

### 🧪 Tests

An end-to-end test runs the whole workflow against a throwaway **local** database, which it erases:

```bash
# macOS / Linux
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/captrack_test npm test
```

```powershell
# Windows PowerShell
$env:TEST_MONGODB_URI="mongodb://127.0.0.1:27017/captrack_test"; npm test
```

---

## ⚙️ Configuration

<details>
<summary><b>Backend (<code>backend/.env</code>)</b></summary>

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Random string, 32+ characters (enforced in production) |
| `INSTITUTION_MASTER_KEY` | for coordinators | Needed to create a coordinator account |
| `FRONTEND_URL` | yes | Allowed CORS origin |
| `JWT_EXPIRES_IN` | no | Default `7d` |
| `PORT`, `NODE_ENV` | no | Default `5000`, development |
| `UPLOAD_DIR` | for disk storage in production | Folder on a **persistent** disk |
| `FILE_STORAGE` | no | `disk` or `gridfs` (PDFs inside MongoDB). Default `disk`; `gridfs` on Vercel |
| `MAX_UPLOAD_MB` | no | Per-file limit. Default `10`; `4` on Vercel |
| `INSTITUTION_NAME` | no | Printed on the interaction sheet (default `Fr. CRIT`) |
| `TRUST_PROXY` | no | Number of reverse proxies in front (default 1 in production) |
| `RATE_LIMIT_PER_IP` | no | Requests per address per 15 minutes (default 20000) |
| `DEMO_MODE` | public demos only | `true` blocks password changes and resets, uploads, staff sign-up and disabling mentors |

</details>

<details>
<summary><b>Frontend (<code>frontend/.env</code>)</b></summary>

| Variable | Purpose |
|---|---|
| `REACT_APP_API_URL` | API address, for example `http://localhost:5000/api` (production builds use `/api`) |
| `REACT_APP_DEMO` | `true` shows one-click demo logins. **Demo installations only.** |
| `REACT_APP_MAX_UPLOAD_MB` | Total upload limit shown in the form, for hosts that cap request size |

</details>

---

## ☁️ Deploy

### Option A: your own server or Render

`npm run build`, then `npm start` with `NODE_ENV=production`. Express serves both the API and the website. A [`render.yaml`](render.yaml) is included; its persistent disk needs a paid plan and is commented out. Alternatively, set `FILE_STORAGE=gridfs`.

### Option B: Vercel (public demo)

The repo includes [`vercel.json`](vercel.json) and a serverless entry at [`api/index.js`](api/index.js). On Vercel, PDFs are stored in MongoDB, and all files in one upload must be under **4 MB**.

> Use a **separate demo database**. Never point a public demo, with its published password, at real records.

1. **Create a demo database user** in Atlas with access to `captrack_demo` only.
2. **Allow Vercel to connect:** under Atlas **Network Access**, add `0.0.0.0/0`. Vercel's addresses change, so this lets any address *try* to connect. It is the reason for the limited user and a strong password.
3. **Seed the demo database** from your computer. The address must name a database containing `demo`:

   ```powershell
   cd backend
   $env:MONGODB_URI="mongodb+srv://DEMO_USER:PASSWORD@YOUR_CLUSTER.mongodb.net/captrack_demo"
   $env:FILE_STORAGE="gridfs"
   npm run seed -- --wipe-remote-database
   ```

   Close that terminal afterwards, so the setting does not linger.
4. **Import the repository** on [vercel.com/new](https://vercel.com/new). Keep **Root Directory** as the repository root and, if asked for an Application Preset, choose **Other**. This is one project: do not use "Import single project" on `backend` or `frontend`. A "multi-service" prompt means the branch being imported has no `vercel.json`.
5. **Add environment variables** on that screen (or later under Project → Settings → Environment Variables). Do not import your local `backend/.env`:

   | Name | Value |
   |---|---|
   | `MONGODB_URI` | the demo database address from step 3 |
   | `JWT_SECRET` | a new random string, 32+ characters |
   | `INSTITUTION_MASTER_KEY` | a new private value |
   | `FRONTEND_URL` | your Vercel address |
   | `DEMO_MODE` | `true` |
   | `REACT_APP_DEMO` | `true` |

6. **Deploy.** Open the link, try a demo login, then add the link to [Live demo](#-live-demo).

Rate limits are counted per serverless instance on Vercel, so they are weaker there than on a single server.

### ✅ Before real college use

- [ ] Fresh `JWT_SECRET` and `INSTITUTION_MASTER_KEY`.
- [ ] No demo data, no `DEMO_MODE`, no `REACT_APP_DEMO`. If a live database was ever seeded, change or disable every demo account.
- [ ] Durable file storage: a persistent disk or `FILE_STORAGE=gridfs`.
- [ ] Scheduled backups of the database and uploads.
- [ ] HTTPS only.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    B[React app<br/>Tailwind, Recharts] -- JSON + JWT --> API[Express API<br/>Helmet, rate limits, Joi]
    API --> DB[(MongoDB)]
    API --> F[(PDF storage<br/>disk or GridFS)]
    API --> R[PDFKit and ExcelJS<br/>reports]
```

```
api/                  Vercel entry
backend/
  src/routes/         auth, shared, student, mentor, coordinator, reports
  src/utils/          access rules, IST dates, analytics, storage, PDF layout
  src/models/         Mongoose schemas
  test/               end-to-end lifecycle test
  seed.js             demo data (content in seed-data.js)
frontend/src/
  components/         app shell, UI kit, task board, work records, team view
  pages/              one dashboard per role
scripts/setup.js      first-run config
docs/                 video, preview and screenshots
```

## 🛡️ Security

| Area | How it works |
|---|---|
| Sessions | The JWT proves identity. Role, status and revocation are re-read from the database on every request. Changing or resetting a password ends other sessions. |
| Staff accounts | New mentors cannot sign in until a coordinator approves them. Coordinators need the master key. |
| Authorisation | One function decides who may see a team's records. |
| Files | PDF only (extension, MIME type and file signature), random stored names, no public folder. Downloads require access to the team. |
| Input | Joi validation on JSON request bodies, `express-mongo-sanitize`, and React's output escaping. The upload form's fields are checked in its handler. |
| Abuse | Per-session and per-address rate limits. Failed sign-ins are limited per account and address. |
| Headers | `helmet` with a Content Security Policy on a Node server; basic security headers on Vercel's static pages |
| Records | Reviews are append-only, signed logbook weeks and published marks are locked, and milestones with work cannot be deleted. Approvals, reviews, marks and administrative changes are audited. Comments and task-board edits are not. |

Please report security problems privately to the maintainer, not in a public issue.

<details>
<summary><b>📡 API routes</b></summary>
<br />

All routes are under `/api`. Everything except `/health` and `/auth/*` needs `Authorization: Bearer <token>`.

| Prefix | Routes |
|---|---|
| `/auth` | `POST login/team`, `login/user`, `register/team`, `register/mentor`, `register/coordinator`; `GET mentors` |
| shared | `GET me`, `announcements`, `phase`, `rubrics`, `notifications`, `teams/:id`, `teams/:id/kanban`, `submissions/:id/files/:index`; `PUT me/password`; `POST notifications/read`; `GET`/`POST submissions/:id/comments` |
| `/student` | `PUT registration`, `project`, `logbook`, `kanban/reorder`, `kanban/:id`; `GET workspace`, `kanban`; `POST submissions`, `kanban`; `DELETE kanban/:id` |
| `/mentor` | `GET pending-teams`, `capacity`, `teams`; `POST approve-team/:id`, `reject-team/:id`, `reviews`, `logbook/:id/sign`; `PUT evaluations` |
| `/coordinator` | `GET overview`, `teams`, `pending-teams`, `mentors`, `milestones`, `evaluations`, `audit-log`; `POST teams/:id/{activate,reject,revoke,force-assign,reset-password}`, `mentors/:id/reset-password`, `evaluations/:id/reopen`; `PUT mentors/:id`, `phase`; create, update and delete for milestones and rubrics; create and delete for announcements |
| `/reports` | `GET pdf/me`, `pdf/:teamId`, `excel` |

</details>

---

## 🗺️ Roadmap: good first contributions

- Individual student logins inside a team (today a team shares one)
- Email notifications and self-service password recovery
- Roll-number verification against the college roster
- Review and viva slot scheduling
- Panel marking with several evaluators per team
- Academic-year archiving and pagination for large cohorts

Fork the repo, make your change on a branch, run the tests and open a pull request.

## 👤 Creator

<div align="center">

### Aarya Mhatre

I build AI-powered systems and full-stack applications, the kind that solve real problems.<br />
I made CapTrack.

[![GitHub](https://img.shields.io/badge/GitHub-Aarya--Mhatre69-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Aarya-Mhatre69)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge)](https://www.linkedin.com/in/aarya-mhatre-3b98a7289/)
[![Instagram](https://img.shields.io/badge/Instagram-aaryamhhatre-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/aaryamhhatre/)

If CapTrack helps your college, a ⭐ is appreciated.

</div>

## 📄 License

MIT © 2026 Fr. Conceicao Rodrigues Institute of Technology, Department of Computer Engineering. See [LICENSE](LICENSE).

<div align="center"><sub>Built for Fr. CRIT. Other colleges are welcome to run it.</sub></div>
