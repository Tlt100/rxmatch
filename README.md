# RxMatch

Compare health plans by the treatments you need: which plans cover them, where prior authorization or step therapy
applies, and what each plan could cost.

Educational tool, not insurance, legal, or medical advice.

| Mode | Page | What it does |
| --- | --- | --- |
| Buying my own plan | `/marketplace` | Marketplace plans by ZIP code, checked against your drugs and doctors |
| Choosing my work plan | `/work` | 2 to 4 Summary of Benefits (SBC) PDFs side by side, checked against drug list PDFs |
| Second Plan Check | `/second-plan` | Whether joining a spouse's or parent's plan fills gaps and is worth the cost |

## Setup

Needs Node 22.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. With no keys it runs on demo data.

### Environment variables

| Name | Needed for | Notes |
| --- | --- | --- |
| `CMS_API_KEY` | Live Marketplace data | Free: [request a key](https://developer.cms.gov/marketplace-api/key-request.html) |
| `GEMINI_API_KEY` | Treatment suggestions for any condition | Optional. Create one in [Google AI Studio](https://aistudio.google.com/apikey) |
| `NEXT_PUBLIC_DEMO_MODE` | `true` forces demo data | Demo data is also used whenever `CMS_API_KEY` is missing |

Both keys are read only on the server. Never commit real values; `.env*` files are ignored by Git.

To add them in Vercel, run each command and paste the value when asked:

```bash
vercel env add CMS_API_KEY production
vercel env add CMS_API_KEY preview
vercel env add GEMINI_API_KEY production
vercel env add GEMINI_API_KEY preview
```

Leave `NEXT_PUBLIC_DEMO_MODE` unset in Vercel to go live. New values apply to the next deployment.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deploying

- Every push to `main` creates a Vercel **preview**.
- Production (https://rxmatch.vercel.app) is deployed on purpose: run `vercel --prod`, or push to the `production` branch.

## Data sources

- **CMS Marketplace API**: counties, plans, premiums and tax credits, drug coverage, doctors. Cached in memory for 24 hours.
- **Your PDFs**: read in the browser with `unpdf`, never uploaded.
- **Gemini**: turns a condition into drug names (`src/lib/server/condition.ts`). It is never asked about coverage, and its
  reply is validated with zod.
- **Demo data**: invented plans in `src/lib/cms/demo.ts`, always shown under a banner.

## How it fits together

| Path | Contents |
| --- | --- |
| `src/app/api` | Server routes. All are POST, so health details never appear in URLs |
| `src/lib/cms` | CMS client, demo data and state marketplace links |
| `src/lib/score.ts` | Access Score: 40% covered, 35% no prior authorization or step therapy, 25% cost |
| `src/lib/sbc.ts`, `formulary.ts` | Reading SBC and drug list PDFs |
| `src/lib/cob.ts` | Second Plan Check: who pays first, combined coverage, cost range, verdict |
| `src/components` | Screens. Answers are kept in React state only |

## Limitations

- **Gemini's free tier is not private.** Google may use what is sent to improve its products, human reviewers may read it, and
  its [terms](https://ai.google.dev/gemini-api/terms) say not to send sensitive or personal information. The app limits this to a short
  condition name, sent only after the person agrees. Turn on billing for the key's project before promoting the site, then update
  the notice in `DrugPicker.tsx` and the About page.
- The Marketplace API says whether a drug is covered, but has **no tier, prior authorization, step therapy or quantity limit
  data**. Live results show these as Unknown, link to the plan's drug list, and let people record what they find. Scores then
  leave that part out and say "Partial".
- States that run their own marketplace are not in the API. The app links to the official site instead.
- Scanned PDFs can't be read, and layouts vary, so every extracted value can be edited.
- The cost math in Second Plan Check is simplified: one coinsurance rate and one yearly amount for both plans.
- The cache and rate limiter live in each server instance's memory, so limits are approximate.
