This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### ChessBuddy email authentication

Keep server credentials in the ignored `.env.local` file for development and in the deployment environment for production.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `JWT_SECRET` | Existing ChessBuddy account database and session signing secret |
| `RESEND_API_KEY`, `RESEND_FROM` | Resend sending key and permitted sender address |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash REST endpoint and write token for signup codes |
| `APP_URL` | Public HTTPS origin for reset links. Defaults to the Vercel production URL when available, or localhost in development. |

Signup requires a six-digit code within two minutes. Each code allows five attempts, and resends have a one-minute cooldown. If Redis cannot store a new code, MongoDB stores its digest with the same limits. Existing users can sign in as before.

Password reset links expire after ten minutes. A successful reset invalidates previous sessions. Run `node --test tests/accessMongo.cjs` with `mongod` on the path to test both flows with temporary data and mocked email and Redis requests.

### Development server

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
