# LinkedIn post scheduler

Write a LinkedIn post, see how it will look, and have it go out at the time you pick. Posts can be text, 1 to 20 images, or one document (PDF, PowerPoint or Word, shown as a swipeable carousel).

It runs on your own computer or server, uses LinkedIn's official API, and has no packages to install.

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

## Keep it running

Posts go out only while the app is running. If it was off at the scheduled time:

- up to 60 minutes late, the post goes out as soon as the app starts
- later than that, it moves to **Needs attention** so nothing appears at an odd hour

For dependable scheduling, run it on an always-on server with HTTPS in front:

```bash
docker build -t linkedin-scheduler .
docker run -d --restart unless-stopped -p 127.0.0.1:3000:3000 -v scheduler-data:/data --env-file .env linkedin-scheduler
```

Set `BASE_URL` to the public HTTPS address, set `APP_PASSWORD`, and add `<BASE_URL>/auth/callback` to the LinkedIn app. Hosts that sleep when idle, or that wipe their disk, will miss or lose posts.

## Good to know

- **No double posts.** If LinkedIn does not confirm a post, the app stops and asks you to check your profile instead of trying again.
- **Limits.** 3,000 characters, 10 MB per image, 100 MB per document. The file sizes are this app's own caps (`lib/media.js`).
- **API version.** LinkedIn retires each version after about a year. When that happens, set a newer `LINKEDIN_VERSION` in `.env`.
- **Your data** is in `data/`: posts, uploads and an encrypted LinkedIn token. Back up the whole folder, and keep it private because it includes the key.
- **Posting slots and checks** (11:00 New York time, Tuesday to Friday) are in `public/rules.js`.

Run the tests with `npm test`. They use a stand-in for LinkedIn and never post.
