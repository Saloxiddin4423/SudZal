# Sud zallarini elektron band qilish tizimi

Next.js App Router, TypeScript, Tailwind CSS, Prisma va PostgreSQL asosidagi Uzbek tilidagi jadval.

## Talablar

- Node.js 20 yoki yangiroq
- PostgreSQL 14 yoki yangiroq
- Asia/Tashkent vaqt mintaqasidagi mijoz kompyuteri

## Lokal ishga tushirish (PostgreSQL o‘rnatmasdan)

Windows’da Node.js 22 yoki yangiroq bo‘lsa:

1. `npm install`
2. `npm run local`
3. http://localhost:3000 ni oching.

`npm run local` loyihaning ichida diskka saqlanadigan PGlite PostgreSQL instance’ni, migrationlarni va 4 ta zalni ishga tushiradi. `.env` faylida bo‘lmasa, lokal `DATABASE_URL` va tasodifiy `SESSION_SECRET` ni o‘zi yaratadi. Baza `data/local-postgres` ichida qoladi; papka Git-ignored. Jarayonni to‘xtatish uchun terminalda `Ctrl+C` bosing.

Administratorni alohida terminalda yaratish uchun `npm run admin:create` buyrug‘ini bajaring. U F.I.Sh., login va parolni so‘raydi. Sudyalar va yordamchilarni tizimga kirgach admin panelidan qo‘shing.

PGlite mahalliy ishlab chiqish uchun PostgreSQL’ning WASM buildidir. Real serverga ko‘chganda `DATABASE_URL` ni odatiy boshqariladigan PostgreSQL manziliga o‘zgartiring va `npm run db:deploy` ishlating.

## Oddiy PostgreSQL ulanishi

1. `npm install`
2. `.env.example` faylini `.env` ga ko‘chiring va PostgreSQL `DATABASE_URL` qiymatini kiriting.
3. Tasodifiy uzun kalit hosil qilib `SESSION_SECRET` ga kiriting (kamida 32 belgi).
4. `npm run db:deploy`
5. `npm run db:seed` — dastlabki to‘rtta zalni yaratadi.
6. `npm run admin:create` — administrator F.I.Sh., login va parolini terminal orqali so‘raydi. Parol kamida 12 belgidan iborat bo‘lsin.
7. `npm run dev`, so‘ng http://localhost:3000 manzilini oching.

Sudyalar va yordamchilar boshlang‘ich seedga kiritilmaydi. Administrator ularni boshqaruv panelidan qo‘shadi. Hech qanday boshlang‘ich parol kodga kiritilmagan.

## Deploy

Node.js server yoki Vercel muhitida `DATABASE_URL` va `SESSION_SECRET` ni deployment secrets sifatida sozlang. Build vaqtida Prisma client yaratiladi. Release bosqichida `npm run db:deploy` ni bajaring; so‘ng `npm start` bilan ishga tushiring. `.env` faylini repozitoriyga qo‘shmang.

## Bandlik qoidalari

Server Dushanba–Juma ish haftasini qo‘llaydi; Shanba va Yakshanbaga bandlik qo‘yilmaydi. Ish vaqti 09:00–18:00, tushlik tanaffusi 13:00–14:00. Har bir sudya ish haftasida jami ko‘pi bilan 22 soat band qilinadi; bekor qilingan bandliklar hisoblanmaydi. Xona/sana va sudya/hafta kalitlari bo‘yicha PostgreSQL transaction advisory lock parallel so‘rovlarni ketma-ket bajaradi; zal to‘qnashuvi `newStart < existingEnd AND newEnd > existingStart` qoidasi bilan aniqlanadi. Jadval 30 soniyada polling orqali yangilanadi.

## Sahifalar

- `/login`, `/dashboard`, `/bookings`
- `/admin` (administrator)
- `/profile`, `/change-password`

Admin panelida sudyalar, foydalanuvchilar, zallar va audit ro‘yxati mavjud.

## Netlify frontend with a local API tunnel

Normal users can view and create bookings without an account. Only the administrator button requires an administrator login; edit and cancel actions remain admin-only.

Netlify cannot reach this computer's database directly. To keep the database local, the local Next.js server must remain running and an HTTPS tunnel must expose its API. Do not expose the PostgreSQL port itself.

1. Deploy this Next.js app to Netlify.
2. Set `FRONTEND_ORIGIN` in local `.env` to the exact HTTPS origin of your Netlify site, for example `https://your-site.netlify.app`, then restart `npm run local`.
3. Open an HTTPS tunnel to the local Next.js server on port 3000.
4. Set `NEXT_PUBLIC_API_BASE_URL` in Netlify environment settings to that tunnel URL and redeploy.

If the tunnel URL changes, update the Netlify variable and redeploy. Keep `.env` and `data/local-postgres` out of Git. This setup depends on the local computer and its internet connection remaining available.

## Netlify frontend with a Render API

The `render.yaml` Blueprint deploys this Next.js application as a Render web service. The service provides the API routes; the Netlify build provides the public frontend.

1. Create a Render Blueprint from this repository and select the Free web service.
2. Create a dedicated hosted PostgreSQL database and set `DATABASE_URL` on Render to its connection string. Do not point it at the local PGlite database: Render cannot reach a database on the local computer without a tunnel.
3. After the Render service deploys, set Netlify's `NEXT_PUBLIC_API_BASE_URL` to the Render service URL (for example, `https://sud-zallari-api.onrender.com`) and redeploy the Netlify site.
4. Keep `FRONTEND_ORIGIN` on Render set to the exact Netlify site origin so browser API requests and administrator sessions work across the two hosts.

To copy local data into the new PostgreSQL database, put its connection string in the ignored `.env` file as `TARGET_DATABASE_URL` and run `npm run db:migrate-cloud`. The script deploys the Prisma schema and copies users (including the existing password hashes), judges, courtrooms, bookings and audit entries without deleting local data. Verify the counts before switching Render to the new database URL.

The Render Free web service sleeps after 15 minutes without requests. The first request after it sleeps can take about one minute. The hosted PostgreSQL database is separate from the Render web service; use a database provider and plan appropriate for the booking records, and keep a backup before moving existing data.
