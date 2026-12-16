# CODE52 — Supabase setup

This repository currently contains a static storefront and an admin dashboard preview. The SQL schema is prepared, but no Supabase project is connected yet.

## 1. Create the Supabase project

1. Create a project in the Supabase dashboard.
2. Choose a strong database password and store it in a password manager.
3. Wait until the database is ready.
4. Open **SQL Editor** in the project dashboard.
5. Open `supabase/schema.sql` from this repository, copy the full contents, and run it in the SQL Editor.

The schema creates the product catalog, product variants, product images metadata, orders, order items, customer profiles, row-level security policies, and a public `product-images` storage bucket.

## 2. Create the first administrator

1. In Supabase, open **Authentication → Users** and create the administrator account using an email address controlled by the store owner.
2. Confirm the account is verified.
3. Copy that user's UUID from the Users page.
4. In SQL Editor, run the following statement after replacing the placeholder with the exact UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'PASTE_AUTH_USER_UUID_HERE';
```

New users receive the `customer` role automatically. Never allow signup metadata or browser requests to assign the `admin` role.

## 3. Values needed for the frontend connection

From **Project Settings → API** (or **API Keys**, depending on the dashboard version), obtain:

- Project URL
- Publishable key (or legacy anon/public key)

These two values are intended for browser use when Row Level Security is correctly configured. They are not passwords, but should still be shared only through the intended project configuration.

**Never share, commit, or place the secret/service_role key in browser code, GitHub, or a public frontend environment variable.** It bypasses Row Level Security.

## 4. Production safeguards

- Keep Row Level Security enabled on every exposed table.
- Do not create a public insert policy for orders.
- Order creation must be implemented as a server-side Edge Function that validates product prices, stock, quantities, and totals on the server.
- Payment confirmation must come from a verified payment-provider webhook, not from a browser redirect or client-side status update.
- Configure authentication redirect URLs for the final domain after `code52.shop` DNS and HTTPS are connected.
- Test admin access, anonymous catalog access, and denied customer access before publishing real product/customer data.

## Current implementation status

- [x] Initial database schema and RLS policies committed.
- [x] Default customer profile creation on signup.
- [ ] Supabase project created and schema applied by owner.
- [ ] Project URL and publishable key configured in Render.
- [ ] Storefront connected to live product data.
- [ ] Admin login and product management connected.
- [ ] Server-side order creation and payment integration implemented and tested.

Do not accept real orders or payments until the unfinished items above are implemented and verified.
