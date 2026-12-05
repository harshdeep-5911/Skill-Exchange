# Skill Exchange

Trade skills instead of money. Skill Exchange is a web app where people offer what they're good at
(design, code, writing, tutoring…), find others with the skills they need, chat, and pay for work
with **credits** earned by helping someone else.

You don't need to swap directly with the same person: design a logo for Asha, earn credits, and spend
them on Ben fixing your website.

## Features

- **Accounts with email verification.** Sign up, confirm with a one-time code sent by email, and reset
  a forgotten password the same way.
- **Profiles.** Skills you offer, skills you're looking for, experience, profile photo and portfolio link.
- **Matching.** Find people whose skills match what you need, and who need what you offer.
- **Service requests.** Ask someone for help; they accept or decline.
- **Real-time chat** between matched members.
- **Trades paid in credits.**
  - Agree on the work and a price (25, 50 or 100 credits) in chat.
  - When the trade starts, the payer's credits are held so they can't be spent elsewhere.
  - The worker marks the work **delivered**. The payer then has **7 days** to pay, or send it back with a
    note on what's missing. If they do neither, the worker is paid automatically.
  - Either side can cancel before delivery, and the held credits go back to the payer.
- **Ratings and reviews.** After a completed trade, each side rates the other from 1 to 5 stars. Only
  members with **4+ stars from at least 3 reviews** can be paid the top price of 100 credits.
- **Credit history.** Every credit earned, held, refunded or received as welcome credits is listed.
- **Welcome credits.** New members get 100 credits once, after verifying their email, so they can pay
  for a first trade.

## Tech stack

| Part      | Built with |
|-----------|------------|
| Frontend  | React 19, React Router, Axios, Socket.IO client, lucide-react icons |
| Backend   | Node.js, Express, Mongoose, Socket.IO, JWT, bcrypt |
| Database  | MongoDB (MongoDB Atlas in production) |
| Services  | Cloudinary (profile photos), Nodemailer (verification emails) |

## Project structure

```
backend/
  server.js          Express + Socket.IO server, starts background jobs
  config/            MongoDB connection
  models/            User, Chat, ServiceRequest, Agreement (trade), Review, CreditTransaction
  routes/            auth, users, match, service-requests, chat, agreement, credits, reviews
  middleware/        JWT auth check
  utils/             emails/codes, credit ledger, trade payouts, startup data fixes
frontend/
  src/pages/         Home, Signup, Login, VerifyEmail, ForgotPassword, Dashboard, Profile,
                     Services, SkillExchange, Chat, Credits, PublicProfile
  src/components/    TradePanel, Stars, Avatar, Toast, SkillPicker…
  src/lib/           API client, socket, validation helpers
```

## Running it locally

**You need:** Node.js 18.11 or newer, and a MongoDB database (local, or a free MongoDB Atlas cluster).

### 1. Backend

```bash
cd backend
cp .env.example .env     # then fill in your own values (see below)
npm install
npm run dev              # http://localhost:5000 (or the PORT in .env)
```

| Variable | What it is |
|----------|------------|
| `MONGO_URI` | MongoDB connection string, including a database name, e.g. `.../skill-exchange` |
| `JWT_SECRET` | Long random string used to sign logins. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary account, for profile photos |
| `BREVO_API_KEY`, `EMAIL_FROM` | Sends verification codes through [Brevo](https://www.brevo.com)'s HTTP API. Use this in production: hosts like Render block outgoing SMTP. `EMAIL_FROM` must be a sender verified in Brevo, e.g. `SkillLink <you@example.com>` |
| `EMAIL_SERVICE`, `EMAIL_USER`, `EMAIL_PASS` | Fallback for local development when `BREVO_API_KEY` is empty. For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833), not your normal password. Without either, codes are printed in the backend terminal (development only) |
| `PORT` | Optional. Defaults to 5000 |
| `CLIENT_URL` | Optional. The frontend's address, for CORS. Defaults to `http://localhost:3000` |

### 2. Frontend

```bash
cd frontend
cp .env.example .env     # set REACT_APP_API_URL to the backend address
npm install
npm start                # http://localhost:3000
```

Restart `npm start` after changing `frontend/.env`.

## Deploying

- **Backend (e.g. Render):** root directory `backend`, start command `npm start`. Add every variable from
  `backend/.env` in the host's environment settings, and set `CLIENT_URL` to the deployed frontend URL.
  In MongoDB Atlas → Network Access, allow the host to connect. Set `NODE_ENV=production` and
  use Brevo (`BREVO_API_KEY`, `EMAIL_FROM`) for email.
- **Frontend (e.g. Vercel):** root directory `frontend`, build command `npm run build`, output `build`.
  Set `REACT_APP_API_URL` to the deployed backend URL.

## Security

Never commit `.env` files: they're listed in `.gitignore`. Only the `.env.example` templates, which
hold placeholders, belong in the repository.
