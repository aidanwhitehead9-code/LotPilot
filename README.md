# LotPilot

Inventory pricing dashboard for independent car dealerships. Automatically fetches market comps from MarketCheck and suggests whether to raise, lower, or hold each vehicle's listed price.

## Tech stack

- **Next.js 15** (App Router, server + client components)
- **Supabase** (Postgres database, auth, row-level security)
- **MarketCheck API** (US market comp data, converted to CAD)
- **Tailwind CSS** (dark mode via class strategy)
- **Vercel** (deployment)

## Environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase dashboard → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase dashboard → Project Settings → API |
| `MARKETCHECK_API_KEY` | MarketCheck developer portal |

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Database setup

Run the following in your Supabase SQL editor to enable row-level security:

```sql
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own vehicles"
  ON vehicles FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own vehicles"
  ON vehicles FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own vehicles"
  ON vehicles FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own vehicles"
  ON vehicles FOR DELETE USING (auth.uid() = user_id);
```

## Deploy to Vercel

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project → Import your GitHub repo
3. Add the three environment variables listed above in the Vercel dashboard
4. Click **Deploy**

Vercel handles HTTPS and HTTP→HTTPS redirects automatically.

## Key notes

- MarketCheck returns **USD asking prices** from US dealers near Niagara (43.16, -79.25). Converted to CAD with `USD_TO_CAD = 1.38` × `CANADIAN_MARKET_ADJUSTMENT = 0.85`.
- Pricing status uses a **±3% band** (`PRICED_RIGHT_BAND` in `lib/pricing/calculator.ts`).
- MarketCheck free tier: 500 calls/month at 5 calls/second. Refresh processes vehicles sequentially with 300ms gaps.
