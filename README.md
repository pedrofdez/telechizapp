# ✈ Telechizapp

A self-hosted expense tracker for friend groups on trips. Log expenses as you go, see who owes whom, and get a minimal settlement plan at the end.

## Features

- Phone number + PIN login (no email, no OAuth)
- Create trips and invite members
- Add expenses — who paid, how much, split equally among chosen members
- Automatic settlement calculation (minimum number of transfers to settle all debts)
- Admin panel to manage users and trips
- Mobile-first dark UI
- English, Spanish, and French — auto-detected from browser, switchable per user

## Stack

- **Node.js 22+** — runtime (uses built-in `node:sqlite`)
- **Express 4** — web framework
- **TypeScript 5** — strict mode
- **bcryptjs** — PIN hashing
- **Vanilla CSS + server-rendered HTML** — no frontend build step

## Getting started

```bash
npm install
npm run build
npm start
```

Open [http://localhost:8000](http://localhost:8000).

In development, the following test users are seeded automatically on first run (all with PIN `0000`):

| Name    | Phone     | Role  |
|---------|-----------|-------|
| Pedro   | 600000000 | Admin |
| Alvaro  | 600000001 |       |
| Bruno   | 600000002 |       |
| Lucia   | 600000003 |       |
| Juan    | 600000004 |       |
| Sofia   | 600000005 |       |
| Marta   | 600000006 |       |
| Elena   | 600000007 |       |

### Hot reload (development)

```bash
npm run dev
```

Watches `src/` for changes to `.ts`, `.html`, and `.css` files and restarts automatically.

## Configuration

All config via environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8000` | HTTP port |
| `DB_PATH` | `./data/expenses.db` | SQLite file path |
| `ADMIN_PHONE` | `+1234567890` | Admin phone (production seed) |
| `ADMIN_NAME` | `Admin` | Admin display name |
| `ADMIN_PIN` | `0000` | Admin initial PIN |
| `SECRET_KEY` | — | Cookie signing secret |
| `NODE_ENV` | `development` | Set to `production` on server |

## Deployment

Targets Ubuntu 22.04+ with a domain already pointing to the server. Code is synced via GitHub — push from your machine, pull on the server.

### First-time install

```bash
ssh root@YOUR_SERVER_IP

# Clone the repo into /opt/telechizapp
apt-get update && apt-get install -y git
git clone https://github.com/YOUR_USER/telechizapp.git /opt/telechizapp

# Run the deploy script
cd /opt/telechizapp
sudo bash deploy.sh yourdomain.com
```

The script installs Node 22, [Caddy](https://caddyserver.com) (auto-HTTPS), compiles the app in place, and configures a systemd service.

Before starting the service, set your credentials:

```bash
sudo nano /etc/systemd/system/telechizapp.service
# Edit ADMIN_PHONE, ADMIN_PIN, SECRET_KEY

sudo systemctl daemon-reload
sudo systemctl start telechizapp
```

### Updating

Push to GitHub from your machine, then on the server:

```bash
cd /opt/telechizapp
sudo bash update.sh
```

`update.sh` does `git pull`, rebuilds, and restarts the service.

**Logs:** `sudo journalctl -u telechizapp -f`
**Database:** `/opt/telechizapp/data/expenses.db` — back this file up regularly. It is `.gitignore`d so updates won't touch it.

## Settlement algorithm

For each trip member: `net = total paid − total share owed`

Positive net → owed money. Negative net → owes money.

A greedy two-pointer pass over sorted creditors and debtors produces the minimum number of transfers needed to settle all debts.

Example: A pays €90 for dinner split 3 ways → B pays A €30, C pays A €30. Two transfers, not three.
