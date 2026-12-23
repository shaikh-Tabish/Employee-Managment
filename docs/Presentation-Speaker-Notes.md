# Presentation Speaker Notes — Employee Management System & HR Workspace

Companion to `docs/Project-Presentation.html` (present fullscreen in browser; use arrow keys) and `docs/Project-Presentation.pdf` (18 slides, one per page).

---

## Slide 1 — Title
> "This is my Employee Management System and HR Workspace. I built it from business requirements all the way to a live Vercel deployment. Today I'll walk through the requirements, the code, the admin console, and the deployment challenges I solved."

## Slide 2 — Agenda
> "I'll cover six parts: BRD and requirements, technology stack and architecture, code and data design, the admin console, the step-by-step path from BRD to deployment, and finally verification plus a quick live demo."

## Slide 3 — BRD / Problem Statement
> "The starting problem was that employee data was scattered — spreadsheets for records, separate sheets for leave and attendance, and no verified login or proper employee numbering. The goal was one secure portal where employees manage their profile and HR manages everything from a single workspace, including an admin who can control designations."

Mention scope: responsive web app, real database, real email, cloud hosting; out of scope: native mobile apps and SMS OTP.

## Slide 4 — Functional & Non-Functional Requirements
> "Functional requirements are the features: signup with OTP verification, login and password reset, profile completion, employee CRUD with sequential IDs, nine HR modules, and the admin console. Non-functional requirements are how well it must work: bcrypt password hashing, signed httpOnly JWT sessions, hashed OTP and reset tokens, atomic ID generation, clear validation errors, and deployment on free tiers."

## Slide 5 — Technology Stack & Roles
Be ready to explain each role in one sentence:
- **Next.js 16 (App Router):** full-stack framework — server-rendered pages plus API route handlers, and native Vercel deployment.
- **React 19:** interactive client-side forms, tables, and panels.
- **TypeScript:** catches type errors across pages, API payloads, and database models before build.
- **Tailwind CSS 4:** utility classes for consistent, responsive styling without custom CSS files.
- **Prisma 6:** typed MongoDB schema with 21 models, generated client, and `prisma db push`.
- **MongoDB Atlas:** cloud document database `employeedata`, free tier.
- **Resend:** transactional email API for OTP codes, reset links, and welcome emails.
- **bcryptjs:** salted, slow password hashing.
- **Node.js crypto:** HS256 JWT signing, HMAC-SHA256 OTP hashing, SHA-256 reset tokens.
- **Vercel + GitHub:** automatic deployment from `main`, env var management, HTTPS.
- **ESLint:** static quality gate (`npm run lint`).

## Slide 6 — Architecture
> "The app has three layers. The presentation layer is Next.js pages and React components. The business layer is API routes plus `lib` modules for auth, admin rules, validation, and domain stores. The data layer is a cached Prisma client talking to MongoDB Atlas, and `Service/emailService.ts` talking to Resend. Protected pages always follow the same sequence: `connection()`, `getSession()`, load employee, check profile completeness, then render."

## Slide 7 — Project Structure
> "Everything follows Next.js App Router conventions: `app/` holds pages and `app/api/` holds the 35 REST route files; `components/` holds reusable UI panels; `lib/` holds all reusable server logic; `Service/` handles emails; `prisma/schema.prisma` defines the data model; `docs/` contains the beginner guide and this presentation."

## Slide 8 — Database Design
> "There are 21 Prisma models. `Employee` is the core record with a unique `employeeId` and unique `email`. `Counter` holds the sequential ID sequence. The remaining collections support each HR module — leave requests, attendance records and regularizations, payslips and tax, goals/feedback/appraisals, courses, surveys, tickets, and so on. MongoDB documents let each module evolve independently while sharing `employeeId` as the business key."

## Slide 9 — Authentication & Security
> "Signup collects only name, email, password and confirm password, creates a `registered` account, and emails a 6-digit OTP. Only an HMAC-SHA256 hash of that OTP is stored; it expires in 10 minutes, allows 5 attempts, and has a 60-second resend cooldown. Verifying the OTP changes status to `active`. Login compares a bcrypt hash and issues an HS256 JWT in an `httpOnly` cookie for 7 days. Production requires `AUTH_SECRET`. Forgot-password uses a single-use SHA-256 token valid for 1 hour and always returns a generic response so emails cannot be enumerated."

## Slide 10 — Sequential IDs & Employee CRUD
> "A key requirement was employee IDs starting at `EMP-101` that never reuse deleted numbers. `nextEmployeeId()` scans existing `EMP-*` values for the highest number, then runs an atomic MongoDB `findAndModify` on the `counters` collection with `$max` and `$add: 1`. Even if two signups happen simultaneously, they get different IDs, and deleting an employee leaves a gap that is never filled. The `/api/employees` family handles listing with search/sort/pagination, creation with OTP issuance, updates, deletes, stats, and CSV export."

## Slide 11 — Pages & Components
> "Auth pages handle signup, OTP, login, forgot/reset password, and profile completion. Every workspace page shares `WorkspaceHeader`, which provides the 11 navigation tabs and logout. Each page loads initial data on the server and delegates interactivity to a dedicated client component like `LeaveManagement` or `AdminPanel`."

## Slide 12 — HR Modules
Briefly demo each in one line:
> "Attendance uses GPS coordinates against the office radius and supports shifts and regularizations. Leave has five types with fixed yearly allowances, excludes weekends, and blocks overlapping requests. Payroll provides payslips and tax computation. Expenses handles travel requests and reimbursement claims. Performance covers OKRs, feedback and appraisals. Learning tracks courses. Engagement covers recognitions and surveys. Directory includes a searchable list and interactive org chart built from `managerEmployeeId`. Helpdesk manages tickets."

## Slide 13 — Admin Console (newest feature)
> "I added a dedicated `/admin` page. Only emails listed in `ADMIN_EMAILS` can open it; `shktabish822@gmail.com` is configured as admin. The admin sees the full employee list with search and filters and can edit each employee's designation, department, and status, then click Save. Authorization is enforced both on the page and in the `GET`/`PATCH` API: 401 if not signed in, 503 if `ADMIN_EMAILS` is not configured, 403 if not an admin. Admins cannot lock themselves out by deactivating their own account, and on login an admin goes straight to `/admin`."

## Slide 14 — Code Walkthrough
> "Three design choices are worth highlighting. First, `lib/prisma.ts` uses the standard `@prisma/client` import so Vercel resolves the Linux query engine correctly. Second, protected pages follow one repeatable server-side guard pattern. Third, `lib/api-response.ts` maps domain errors into consistent HTTP statuses, and `/api/health` exposes non-secret diagnostics — database host, user, fingerprint, and `adminEmails` — which made debugging production issues fast without leaking secrets."

## Slide 15 — BRD → Deployment Steps
> "Execution happened in eight steps: requirements and stack selection; project initialization and Prisma schema push; auth, OTP and profile; employee CRUD and the atomic ID counter; nine HR modules; the admin console; QA with lint, build and smoke tests; and finally pushing to GitHub and deploying on Vercel with environment variables configured for Production."

## Slide 16 — Local Setup & Env Variables
> "Locally the workflow is `npm install`, `npx prisma db push`, `npm run dev` on port 5000, then `npm run lint` and `npm run build`. Secrets live in `.env.local`, which is gitignored, so they never reach GitHub. Vercel needs its own copy of `DATABASE_URL`, `AUTH_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `APP_URL`, `ADMIN_EMAILS`, and the `NEXT_PUBLIC_OFFICE_*` geo defaults."

## Slide 17 — Production Issues Solved
> "Deployment surfaced several real problems, and each is documented here. Prisma's Linux query engine was missing because a custom client output got bundled by Next.js — fixed with the standard import, `rhel-openssl-3.0.x` binary target, `serverExternalPackages`, and output file tracing. Generic 'Failed to sign in' errors were fixed with typed config errors and server logging. MongoDB SCRAM bad auth came from wrong or unencoded credentials in Vercel. A DNS SRV error came from a one-character typo in the cluster host. Finally, admin access required `ADMIN_EMAILS` on the active Production deployment plus a redeploy. Health diagnostics let us verify every fix."

## Slide 18 — Verification & Demo
> "Verification: lint clean, production build passing with 11 pages and 35 API routes, and admin API smoke tests returning 401 for anonymous, 403 for non-admin, 200 with all employees for admin, plus successful PATCH and revert. I'll now do a quick live demo of signup/OTP, employee workspace, and admin designation update."

---

## Likely Q&A Answers

- **Why MongoDB instead of SQL?** Flexible documents fit nine different HR modules with varying fields; Atlas free tier is sufficient; Prisma still gives typed schema safety.
- **Why `prisma db push` instead of migrations?** MongoDB with Prisma 6 works well with schema push for this project; no migration history needed.
- **How are passwords and OTPs protected?** Passwords use bcrypt (cost 10); OTPs are HMAC-SHA256 hashed with `AUTH_SECRET`; reset tokens are SHA-256 hashed and single-use.
- **How is admin access different from HR reviewer access?** HR reviewers fall back to demo mode when `ADMIN_EMAILS` is unset; `/admin` is strict and denies access unless `ADMIN_EMAILS` is explicitly configured.
- **What happens if an employee is deleted?** The `counters` sequence is never decremented, so the deleted `EMP-xxx` ID is never reused.
- **Does this need a paid Vercel or Atlas plan?** No — the Hobby and Atlas M0 free tiers are enough.
