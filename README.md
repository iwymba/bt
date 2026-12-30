# ORVA Business Manager

The team's tool for tracking clients, call-backs and incoming inquiries.

## Run it

Requires **Node.js 24 or newer**. Data is stored in **Supabase (Postgres)**.

### 1. Database (one time)

Supabase project ref: `ukcgconctrbzupehiwyv`.

1. Open the Supabase **SQL Editor**. Paste and **Run** each file in `supabase/migrations/`, in order:
   - `20261230000000_init.sql` (the tables)
   - `20261230010000_app_exec.sql` (the server's query function)
2. Go to **Project Settings → API Keys → Secret keys** and copy the secret key (`sb_secret_…`).
3. In `.env.local`, set `SUPABASE_SECRET_KEY=` to that key. It is server-only: never prefix it with `NEXT_PUBLIC_`, never share it and never commit it.

The secret key is used only on the server. Row Level Security is on for every table with no policies, and only the secret key may call `app_exec`, so the publishable key cannot read any data.

If something is missing or wrong, the app opens **/setup**, which says what to fix. You can also open `/setup` any time to check the connection.

Alternative to step 2–3: set `DATABASE_URL` to the **Connect → Transaction pooler** URI (port 6543) with your database password filled in. When it is set, it is used instead of the secret key.

### 2. Start

```bash
npm install
npm run dev          # development: http://localhost:3000
# or
npm run build && npm start   # production
```

First login: **admin@company.com / admin123**. This account is created automatically while the users table is empty. Change the password right away under **Settings**, then add your staff under **Team**.

Other settings live in `.env.local` (see `.env.example`): company name (`ORVA`), session secret, time zone (default `Asia/Colombo`) and the country code used for WhatsApp links (default `94`).

Backups: Supabase backs the database up daily. You can also download a copy under **Database → Backups**.

### Phones

The layout is built for phones. It has a bottom tab bar with a quick **+** button, card lists instead of tables, and large touch targets. On a phone, open the site and choose **Add to Home Screen** to use it like an app.

## What it does

**Clients**
- Record each client's mobile, WhatsApp and email.
- Record how they were reached (phone call, WhatsApp, email, in person).
- Record the company, contact name, location, business status and requirements.
- When you type a number that already exists, the app warns you so the client isn't added twice.
- **Log contact** on a client page records each call or message, with its outcome and notes. Together these build a full history.
- Outcomes such as *No answer*, *Busy* or *Call back later* create a call-back reminder automatically.
- Filters: status, how reached, priority, owner, overdue, due today and search.
- **Export CSV** opens in Excel.

**Inquiries**
- Log a product question from WhatsApp, a call, email and so on.
- Record the number, what they asked for, priority, and who should follow it up and by when.
- The assigned employee gets a reminder.
- The employee logs the result of the call (contacted, qualified or closed).
- One click turns an inquiry into a client, or links it to an existing one.
- Tabs: New (unassigned), Mine, Open, Converted and Closed. Anyone can **Take it** on an unassigned inquiry.

**Reminders**
- Shows what's overdue, due today and coming up.
- Quick actions: done, snooze 1 hour, or move to tomorrow.
- Managers can see everyone's reminders.

**Dashboard**
- Your follow-ups for today, new inquiries and inquiries assigned to you.
- The client pipeline, inquiry channels and team activity.

**Team (managers and admins)**
- Each member's clients, deals won, open inquiries and overdue items.
- Admins can add members, change roles, reset passwords and deactivate accounts.

### Roles

| Role | Can do |
|---|---|
| Employee | Add and update clients and inquiries, manage own reminders |
| Manager | All of the above, plus see everyone's reminders, the Team page, and delete clients |
| Admin | All of the above, plus add or deactivate staff and change roles |
