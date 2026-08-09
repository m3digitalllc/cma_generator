# NC Land Ops Maintenance

A mobile-first **PWA** (installable web app) for **North Carolina Land Ops LLC**
crews to run daily equipment inspections, log maintenance, track faults, and stay
on top of service intervals — in the field, from any phone or tablet.

Built with **React + TypeScript + Vite + Tailwind**, backed by **Supabase**
(Postgres, Auth, Storage) with row-level security.

---

## Features

- 📋 **Daily inspection checklists** per machine, grouped by category (Fluids,
  Undercarriage, Safety, Hydraulics, …). Pass / Fail / N/A for each item.
- 🧰 **Fully admin-editable** equipment and checklist items — add machines, edit
  checkpoints, reorder, and mark items as "photo required on fail."
- 👷 **Individual accounts with roles.** Operators run inspections and report
  faults; admins also manage equipment, checklists, service schedules, and users.
- 📷 **Photo attachments** — snap photos of issues straight from the phone camera.
- ⛽ **Hours / mileage tracking & service reminders** — record the meter on each
  inspection; the app flags service tasks (oil, filters, greasing, bearings…)
  that are due by hours, miles, or calendar days.
- 🔧 **Fault reporting & follow-up** — failed checklist items can spawn a tracked
  fault with severity and an open → in progress → resolved workflow.
- 🕑 **History & export** — browse past inspections per machine/operator, view a
  printable inspection report (Save as PDF), and export logs to CSV.
- 📲 **Installable & offline-friendly** — add to home screen; recent data is
  cached so history/dashboards stay viewable with a weak signal.

## Fleet (seeded, editable)

Compact Track Loader · Mulching Head Attachment · Mini Excavator · Truck · Trailer
— each with a starter checklist and service schedule you can tailor in the app.

---

## Getting started

### 1. Install & run

```bash
npm install
npm run dev
```

The app ships with the connection to its Supabase project baked in (the
publishable/anon key is safe to expose — access is enforced by row-level
security). To point at a different project, copy `.env.example` to `.env` and set
`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

### 2. First login = admin

Open the app and **Create Account**. The **first account created becomes the
admin** automatically. Everyone who signs up afterward joins as an **operator**;
promote them from the **Admin** screen if needed.

> Supabase email confirmation is on by default. Confirm the address from the
> email, then sign in. (An admin can disable confirmation in the Supabase
> dashboard under Authentication → Providers → Email for a faster crew rollout.)

### 3. Build for production

```bash
npm run build      # outputs to dist/
npm run preview    # serve the production build locally
```

Deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages, etc.).
Configure the host to serve `index.html` for all routes (SPA fallback).

---

## Project structure

```
src/
  lib/           supabase client, domain types, utilities (service-due math, CSV)
  context/       AuthContext (session + profile + role)
  components/    Layout (bottom nav), Photos (camera upload/gallery), UI atoms
  pages/         Login, Dashboard, Equipment, Inspection flow, Faults, History, Admin
supabase/
  migrations/    schema, RLS policies, storage, triggers (source of truth)
  seed.sql       starter fleet + checklists (no-ops if data already exists)
```

## Data model

`profiles` · `equipment` · `checklist_items` · `inspections` ·
`inspection_items` · `faults` · `service_tasks` · `attachments`

Key behaviors enforced in the database:

- **First user → admin** via an `auth.users` insert trigger.
- **Role escalation blocked** — only admins can change a profile's role.
- **Meter auto-sync** — submitting an inspection advances the machine's meter
  (never backwards) through a security-definer trigger, so operators keep meters
  current without direct write access to `equipment`.
- **Row-level security** on every table: everyone reads shared fleet data;
  writes to equipment / checklists / service schedules are admin-only; operators
  own the inspections and faults they create.

### Security note

The Supabase linter reports one intentional warning: `is_admin()` is executable
by signed-in users. That is required — RLS policies call it — and it only returns
the **caller's own** admin status, so it exposes nothing sensitive.
