# ZARMALL — Zero-Cost Launch Guide (Domain + Free Hosting + Free Orders/CRM)

Your ZARMALL storefront and Admin Portal work **immediately in Local Demo Mode** (`npm run dev`). When you're ready to launch live on your domain at **$0/month**, follow these 3 quick steps.

---

## Step 1: Set Up Free Firebase (Orders, Customers & Admin Login)

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com) and create a project (e.g., `zarmall-store`) on the **Spark (Free)** plan.
2. **Enable Firestore Database:**
   - Left menu → **Build → Firestore Database → Create database** (choose a nearby region like `asia-south1` or `europe-west1`).
   - Open the **Rules** tab and paste the contents of `firestore.rules` from this repo, then click **Publish**.
3. **Enable Admin Login:**
   - Left menu → **Build → Authentication → Get started → Email/Password → Enable**.
   - Go to **Users → Add user** and create your admin login (e.g., `admin@yourdomain.com` + strong password).
4. **Copy Web App Keys:**
   - Project Settings (gear icon) → **General → Your apps → Add Web App (`</>`)**.
   - Copy the 6 values into a local `.env` file (copied from `.env.example`).
5. **Sync Your 20 Products (1 Click):**
   - Sign in at `/#/admin`, open **Products**, and click **Sync 20 Seed Products to Firebase**.

---

## Step 2: Deploy Free on Cloudflare Pages (Recommended) or GitHub Pages

### Option A: Cloudflare Pages (Fastest Global CDN + Free SSL)
1. Push this folder to a GitHub repository.
2. Sign up free at [https://pages.cloudflare.com](https://pages.cloudflare.com) → **Connect to Git** → select your repo.
3. Build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add your 6 `VITE_FIREBASE_*` keys under **Settings → Environment Variables**.
5. Go to **Custom domains** → add your domain (e.g., `zarmall.pk`) and point your domain nameservers/CNAME to Cloudflare.

### Option B: GitHub Pages (Already Pre-Configured!)
1. Push this repo to GitHub (`main` branch).
2. In your GitHub repo: **Settings → Secrets and variables → Actions** → add the 6 `VITE_FIREBASE_*` secrets.
3. Go to **Settings → Pages → Source** → select **GitHub Actions**.
4. Under **Custom domain**, enter your domain (e.g., `zarmall.pk`) and add the 4 GitHub Pages `A` records (or `CNAME` for `www`) at your domain registrar, then check **Enforce HTTPS**.

---

## Step 3: Daily COD Store Workflow

- **Storefront URL:** `https://yourdomain.com/`
- **Admin Portal URL:** `https://yourdomain.com/#/admin`
- **Receiving Orders:** New COD orders appear instantly in **Admin → Orders** with a pending badge.
- **Reducing Fake COD Orders:** Customers can tap **Fast-Track Confirmation on WhatsApp** right after checkout, and you can tap the WhatsApp icon beside any order in Admin to verify before packing.
- **Courier Dispatch:** Filter Confirmed orders → click **Export Courier CSV** (PostEx/TCS/Leopards ready) → click **Print COD Packing Slip** inside each order.
- **Customer CRM:** Open **Admin → Customers** to track repeat VIPs and flag Cancelled/RTO numbers automatically.
