# JnP Connect (standalone)
Host and team-member logins with a built-in database file. No outside services, no npm install.

## Run
1. Install Node.js 18+ (nodejs.org)
2. In this folder run: `node server.js`
3. Open http://localhost:3000

First login: **host / host123**. Team usernames are the names in lowercase (e.g. `ramesh`) with password `welcome123`. Everyone must set a new password at first sign-in.

## Put it online
Any host that runs Node works (Render, Railway, Fly.io, a VPS). Start command: `node server.js`.
Your data is the file `data/db.json`, so use a persistent disk and set `DATA_FILE` to a path on it (e.g. `/data/db.json`), otherwise data resets on redeploy. Back that file up regularly.
Use HTTPS (hosts provide it) so logins are encrypted.

## Notes
Passwords are stored hashed (scrypt). Permissions are enforced on the server: members only see their own tasks and can only change status and notes.

## Forgot password
- **Team member:** on the sign-in screen tap "Forgot password?" and enter the username. The host sees a "Reset requested" badge (and a notice on Home), taps **Set password** in the Team tab and gives the person a temporary password. They must choose their own at next sign-in.
- **Host forgot their own password:** stop the server, run `node reset-password.js host NewPass123`, then start the server again. (This needs access to the computer or server the site runs on.)
