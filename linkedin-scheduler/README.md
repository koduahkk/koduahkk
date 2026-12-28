# LinkedIn post scheduler

Write a LinkedIn post, see how it will look, and have it go out at the time you pick. Posts can be text, 1 to 20 images, or one document (PDF, PowerPoint or Word, shown as a swipeable carousel).

It uses LinkedIn's official API and runs on Vercel, your own computer or a server.

## Try it without LinkedIn

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
npm run practice
```

Open http://localhost:3000. Everything works except the final step: nothing is sent to LinkedIn.

## Connect LinkedIn

1. Create an app at https://www.linkedin.com/developers/apps. LinkedIn asks you to link it to a company page; a page you make for this is fine.
2. On the **Products** tab, add **Share on LinkedIn** and **Sign In with LinkedIn using OpenID Connect**.
3. On the **Auth** tab, add this redirect URL: `http://localhost:3000/auth/callback`
4. Make a copy of `.env.example` named `.env`, then paste the client ID and client secret into `.env`.
5. Run `npm start`, open http://localhost:3000 and choose **Connect LinkedIn**.

LinkedIn sign-ins last 60 days. The app warns you from 10 days before.

## Host it on Vercel

Vercel's own free timer runs only once a day, so Upstash QStash wakes the app at each post's exact time. Neon Postgres stores posts and files. All three have free plans.

1. In Vercel, choose **Add New > Project** and import this repository. Set **Root Directory** to `linkedin-scheduler`.
2. Under **Environment Variables**, add `APP_PASSWORD` (10 or more characters; you sign in with it), `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET`. Then deploy. The page shows a database message until the next step is done.
3. In the project's **Storage** tab, add **Neon** (Postgres) and **Upstash QStash**, and connect both to the project. This fills in `DATABASE_URL` and `QSTASH_TOKEN` for you.
4. In **Deployments**, redeploy the latest one so it picks those up.
5. In your LinkedIn app's **Auth** tab, add the redirect URL `https://YOUR-SITE.vercel.app/auth/callback`.
6. Open the site, sign in and choose **Connect LinkedIn**.

Set `BASE_URL` only if you use your own domain. Use the production address: preview deployments are refused, so they cannot send posts. Changing `LINKEDIN_CLIENT_SECRET` signs you out and means reconnecting LinkedIn.

## Run it on your own computer or server

Posts go out only while the app is running. If it was off at the scheduled time:

- up to 60 minutes late, the post goes out as soon as the app starts
- later than that, it moves to **Needs attention** so nothing appears at an odd hour

For an always-on server with HTTPS in front:

```bash
docker build -t linkedin-scheduler .
docker run -d --restart unless-stopped -p 127.0.0.1:3000:3000 -v scheduler-data:/data --env-file .env linkedin-scheduler
```

Set `BASE_URL` to the public HTTPS address, set `APP_PASSWORD`, and add `<BASE_URL>/auth/callback` to the LinkedIn app.

## Good to know

- **No double posts.** If LinkedIn does not confirm a post, the app stops and asks you to check your profile instead of trying again.
- **Limits.** 3,000 characters, 10 MB per image, 100 MB per document. The file sizes are this app's own caps (`lib/media.js`).
- **API version.** LinkedIn retires each version after about a year. When that happens, set a newer `LINKEDIN_VERSION` in `.env`.
- **Your data** is in your Neon database when hosted, with the LinkedIn token encrypted. On your computer it is in `data/`: posts, uploads and an encrypted LinkedIn token. Back up the whole folder, and keep it private because it includes the key.
- **Posting slots and checks** (11:00 New York time, Tuesday to Friday) are in `public/rules.js`.

Run the tests with `npm test`. Set `TEST_DATABASE_URL` to an empty Postgres database to run them there too; it is wiped. They use a stand-in for LinkedIn and never post.
