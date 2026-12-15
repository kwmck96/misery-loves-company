# MiseryLovesCompany

Development name for a training-partner matchmaker by Scissortail Running. Runners post race goals, get matched on goal race, pace and fitness score, and connect through invites that reveal contact details only after acceptance.

## Stack

- React + Vite + TypeScript, deployed on Vercel
- Supabase (Postgres, Auth, row-level security, Edge Functions), project `zusoosridmjamopdgntn` in us-east-2
- Database migrations live in `supabase/migrations`

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

The Supabase publishable key in `.env.example` is meant for the browser. Privacy rules are enforced in the database with row-level security, so never put the service-role key in this repo or in any `VITE_` variable.
