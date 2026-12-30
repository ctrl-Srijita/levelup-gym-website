# Level Up — gym website with member login

## Run it (Windows / Mac / Linux)

1. Install Node.js (LTS version) from https://nodejs.org  — needed once.
2. Open this folder in VS Code, then open the terminal (Terminal > New Terminal).
3. First time only, install the dependencies:
       npm install
4. Start the site:
       npm start
5. Open http://localhost:3000 in your browser.

Stop the server with Ctrl + C. Start it again with `npm start` whenever you want to use the site.

IMPORTANT: open the site through http://localhost:3000, not by double-clicking index.html.
Login and saved history only work when the server is running.

## Where things are

    server.js          the backend (accounts, login, tracker API)
    public/            the website (index.html, css/, js/, assets/)
    data/db.json       the database (members + tracker history) - created automatically
    data/secret.key    signing key for login cookies - created automatically

## Backend API

    POST   /api/register   {name, email, password}
    POST   /api/login      {email, password}
    POST   /api/logout
    GET    /api/me
    GET    /api/logs
    POST   /api/logs       {date: "YYYY-MM-DD", weight, note}
    DELETE /api/logs/:id

## Notes

- Passwords are hashed with bcrypt; login uses an httpOnly cookie valid for 7 days.
- Back up the `data/` folder to keep member accounts and history safe.
- Do not share `data/secret.key`.
- Hosting online: use a Node host (Render, Railway, Fly.io). Set NODE_ENV=production
  and serve over HTTPS. Static-only hosts (Netlify, GitHub Pages) cannot run the backend.
- Change the port with:  set PORT=4000 && npm start   (Windows cmd)

## Troubleshooting

- `npm install` shows EPERM / "operation not permitted": close other terminals and VS Code windows
  using the folder, delete the `node_modules` folder, and run `npm install` again. Keeping the project
  outside OneDrive-synced folders (for example C:\projects\level-up) avoids most of these errors.
- "Cannot reach the server" on the website: the server is not running. Run `npm start`.
- Port already in use: another program uses 3000. Run `set PORT=4000 && npm start` and open http://localhost:4000.
