# 💇 WhiteLabel SalonOS — Mobile-First Salon Booking & Management

A high-performance, white-label salon booking and management web application built with **Next.js (App Router)**, **Tailwind CSS**, **Lucide Icons**, and **Supabase** (with a transparent local fallback mock store for instant zero-config demos).

---

## 🌟 Key Features

### 1. Multi-Tenant White-Label Architecture
- **Dynamic Branding:** Supports URL query parameters (`?salon=aura` or `?salon=velvet`), domain or subdomain mappings.
- **Dynamic CSS Theme Variables:** Brand primary and secondary colors dynamically injected (`--primary-color`, `--secondary-color`).
- **Feature Flags per Salon:**
  - `enable_chairs`: Dynamic chair capacity checks and floor plan monitoring
  - `enable_staff_tiers`: Transparent pricing based on stylist seniority (`New Joiner`, `Intermediate`, `Senior Expert`)
  - `enable_inventory`: Required product tags display for each service (L'Oréal, O3+, Schwarzkopf, Kerastase, etc.)
  - `enable_loyalty`: 5-visit loyalty reward stamp card
  - `enable_instagram`: Embeddable Instagram Reels transformation showcase
- **Pre-Seeded Demo Salons:**
  - **Aura Unisex Salon & Spa** (Solapur, Maharashtra) — Crimson Rose Gold, 5 Styling Chairs, ₹ INR pricing.
  - **Velvet & Mane Studio** (Koregaon Park, Pune) — Royal Indigo, 4 Styling Chairs.

---

### 2. Public Mobile-First Customer Experience
- **Hero Section:**
  - Salon name & tagline
  - Google Rating badge (4.9★ with 482+ reviews)
  - Locality SEO subtitle ("Solapur's Premier Luxury Hair, Skin & Wellness Destination")
  - "Book Appointment" CTA
  - "Check My Loyalty Rewards" quick button
- **Categorized Service Menu (with Indian ₹ Pricing & Product Tags):**
  - **Haircuts & Styling** (Men's Luxury Haircut, Women's Couture Haircut, Global Hair Color)
  - **Facials & Skin** (O3+ Diamond Luxury Facial, Charcoal Detox, 24K Gold Collagen)
  - **Hair Spa & Keratin** (Moroccan Argan Hair Spa, Brazilian Keratin Smoothening, Anti-Dandruff Cryo)
  - **Bridal & Grooming** (Royal Bridal HD Airbrush Makeover, Groom's Royal Maharaja Package)
  - **Massage** (Swedish Deep Tissue, Ayurvedic Kansa Vatki Foot Reflexology)
- **Instagram Reels Showcase:**
  - 3 embeddable Reel cards with high-aesthetic thumbnails, views counter, likes, stylist credit, and interactive preview modal.
- **Dynamic JSON-LD SEO Schema:**
  - Prerendered `HairSalon` Schema in `<head>` for rich Google search snippets.

---

### 3. 4-Step Fast Booking Flow (Zero-Password WhatsApp Flow)
1. **Step 1: Select Services** — Multi-select treatments with live subtotal and duration calculation.
2. **Step 2: Stylist Preference** — Choose **Any Available Stylist** (₹0 standard rate) or select specific staff displaying their expertise badges:
   - `Senior Expert` (+₹250 transparent surcharge)
   - `Intermediate` (+₹100 transparent surcharge)
   - `New Joiner` (Standard ₹0)
3. **Step 3: Date & Time Slot** — Next 7 days date picker; automatically checks `total_chairs` capacity against existing appointments. Full slots show **FULL** and are disabled.
4. **Step 4: Customer Details & Confirmation** — Name + 10-digit Indian WhatsApp number (+91 validation). No passwords or OTP delays.

---

### 4. Post-Booking Confirmation & Boarding Pass
- **Celebratory Confetti** on booking confirmation.
- **Digital Chair Pass:**
  - Reserved Station (e.g. `Chair #3`)
  - Date & Slot Time
  - Stylist Name & Tier
  - List of services & total in INR (₹)
  - Simulated QR Code for front desk check-in
- **1-Tap WhatsApp Button:**
  - Launches `https://wa.me/{salon_whatsapp}` with pre-filled booking slip for immediate confirmation with the salon owner.

---

### 5. VIP Loyalty Club
- Customer enters their WhatsApp number.
- Interactive 5-stamp card tracks visits towards `loyalty_target_visits`.
- When completed (e.g. 5 of 5), displays unlocked reward banner: **"1 Free Hair Spa or Classic Facial"** with VIP promo code.
- Demo quick-fill buttons included (`9876543210` with 4 visits, `9123456780` with 5 visits unlocked).

---

### 6. White-Label Admin & Management Bar
- Floating top bar allows:
  - Switching between salons (`Aura (Solapur)` vs `Velvet (Pune)`)
  - Real-time toggling of white-label feature flags
  - **Live Chair Floor Plan Modal:** visual monitor of all styling chairs, current occupant, and upcoming slot
  - **Appointments Desk Modal:** search and filter bookings, update status (`Confirmed` ➔ `In Chair` ➔ `Completed` ➔ `Cancelled`)

---

## 🛠️ Tech Stack
- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS + Lucide Icons
- **Effects:** Canvas Confetti
- **Backend / Database:** Supabase with SQL schema (`src/lib/supabase-schema.sql`)
- **Fallback Store:** In-memory + `localStorage` mock store for instant zero-configuration demo.

---

## 🚀 Getting Started

### 1. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 2. Test Multi-Tenancy
- Default Demo Salon: [http://localhost:3000?salon=aura](http://localhost:3000?salon=aura)
- Secondary Demo Salon: [http://localhost:3000?salon=velvet](http://localhost:3000?salon=velvet)

### 3. (Optional) Connect to Supabase
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Run the SQL script located in `src/lib/supabase-schema.sql` in the Supabase SQL Editor.
3. Create a `.env.local` file with your credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Restart the server. The application will automatically synchronize with Supabase while keeping the local fallback intact if keys are absent.
