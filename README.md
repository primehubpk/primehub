# PrimeHubMall

The store at primehubmall.com: Next.js on Vercel, Supabase for data, Cloudflare R2 for photos.

## Run it

```bash
npm ci
cp .env.example .env.local   # fill in the values
npm run dev
```

`npm run types`, `npm run lint`, `npm test` and `npm run build` must all pass before a change goes live.

## Where things are

| Folder | What is in it |
| --- | --- |
| `app/[lang]` | Every page a customer sees |
| `app/admin`, `components/admin` | The owner's panel: orders, products, categories, deals, settings |
| `app/api` | Orders, catalogue, admin, Meta ad feed, push, upload bot |
| `components/store`, `components/rod` | Screen parts; `rod` is the shop rod with the turning bangles (its pictures are in `public/rod`, the list in `lib/rod.ts`) |
| `lib` | All rules, each in one place: prices and sizes (`catalog`, `sizes`), orders (`orders`), delivery (`delivery`), database (`db`) |
| `components/edit`, `lib/texts.ts` | The Edit button on the shop for the signed-in owner, and the lines he wrote over |
| `play-store/android-twa` | The Android app that opens this site |

## Putting products on the site

1. **Admin panel**: Products, "Naya product", or "Bohat si photos ek saath" for many at once. The browser makes two sizes and sends them straight to Cloudflare with a short-lived address (`lib/r2.ts`); no photo passes through Vercel. The bucket allows that from the site's own addresses only (its CORS rule).
2. **Photos sent in a chat**: they wait on the branch `photos-inbox`, see `docs/photos-inbox.md`.
3. **Upload bot**: `POST /api/v1/store/products` with the `x-api-key` header.

Photos are never cropped. They are only made smaller, and each keeps its own shape on every screen.

## Good to know

- Pages and what they read are kept for a day, so customers hardly touch the database. Every save in the admin refreshes the shop at once.
- On a Vercel preview the real database is used. Orders placed there are marked "TEST ORDER", but **changes in the admin are real**.
- Two cron jobs send the morning and evening notification (`vercel.json`), which is the limit of Vercel's free plan.
