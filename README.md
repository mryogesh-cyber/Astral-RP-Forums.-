# Astral RP — Forum

A custom RPG/gaming forum built with Node.js, Express, SQLite, and EJS.
Categories, threads, replies, user accounts — built from scratch for you.

Default admin login (change the password after first login is added — there's
no "change password" UI yet, see "Next steps" below):
- username: `admin`
- password: `admin123`

## How to put this online for free, entirely from your phone

You can't run a 24/7 server on a phone, so we deploy the code to a free
cloud host. The steps below work from any mobile browser.

### Option A: Render.com (recommended)

1. Create a free account at render.com (use the mobile browser, "Desktop site" mode works best).
2. Create a free account at github.com if you don't have one.
3. In GitHub's mobile site, create a **new repository** called `astral-rp`.
4. Upload all the files from this project into that repo. On GitHub mobile
   you can use "Add file → Upload files" and select everything (keep the
   folder structure: `views/`, `public/`, `server.js`, `db.js`, `package.json`).
5. Back in Render: **New → Web Service**, connect your GitHub account, pick
   the `astral-rp` repo.
6. Settings:
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: Free
7. Click **Create Web Service**. Render will install dependencies and start
   the app. After a minute or two you'll get a live URL like
   `https://astral-rp.onrender.com`.

Note: on Render's free tier, the service "sleeps" after 15 minutes of no
traffic, and your SQLite database file resets on redeploy (free tier has no
persistent disk). For a hobby forum this is fine to start. If you outgrow
it, the free tier's persistent disk add-on or a hosted database is the next
step — happy to help with that later.

### Option B: Railway.app (alternative)

Same idea: push the code to GitHub, then in Railway choose
**New Project → Deploy from GitHub repo**, pick this repo, and it auto-detects
the Node app and runs `npm install && npm start`.

## Running locally first (optional, if you ever use a computer)

```
npm install
npm start
```
Then open http://localhost:3000

## Project structure

```
astral-rp/
├── server.js        All routes (home, auth, categories, threads, posts, profile)
├── db.js             Database schema + seed data (default categories + admin user)
├── package.json      Dependencies
├── views/            EJS templates (the pages)
└── public/css/       Stylesheet (the "Starcharts" theme)
```

## Next steps you might want

- A "change password" / edit profile page
- Image uploads for avatars
- Markdown formatting in posts
- Search
- Moderation tools (delete/edit posts, lock/pin threads via UI — currently
  only possible by editing the database directly)

Just ask and I can add any of these.
