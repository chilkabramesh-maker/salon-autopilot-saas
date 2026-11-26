# A-to-Z QA & Bug Audit Report — WhiteLabel SalonOS

**Audit Scope:** Full-stack audit of `/`, `/?chair=1`, `/?mode=walkin`, `/admin`, `/super-admin`, `mockStore`, `storage`, and responsive Desktop (`1440×900`) + Mobile (`390×844`) viewports.

---

## Itemized Bug & Issue Register (All Fixed)

| ID | Severity | File Path | Root Cause & Fix Summary | Status |
|---|---|---|---|---|
| **BUG-01** | **Critical** | `src/components/SalonApp.tsx` | **Cross-Route State Sync:** Added client mount synchronization in `SalonApp` reading `?salon=...` from `mockStore` (`localStorage`) and updating `document.title` so custom salons and SEO/Reels edits from `/super-admin` reflect immediately on `/`. | `[FIXED]` |
| **BUG-02** | **High** | `src/lib/seedData.ts` | **SSR Hydration Mismatch (`Date.now()`):** Replaced dynamic `Date.now()` at module scope with deterministic ISO timestamp anchor so SSR and client initial state match cleanly. | `[FIXED]` |
| **BUG-03** | **High** | `src/components/admin/LiveFloorTab.tsx`, `RetentionTab.tsx` | **Timer & Date Hydration Mismatch:** Guarded live timer ticks and `daysSince` calculations with a `mounted` client-only effect so SSR HTML and initial client render never diverge. | `[FIXED]` |
| **BUG-04** | **High** | `src/components/LoyaltyModal.tsx` | **Redeemed Coupon Reuse Loophole:** Updated `LoyaltyModal` to check `record.coupon_redeemed` and display a locked "Coupon Already Redeemed" state with single-use expiry metadata. | `[FIXED]` |
| **BUG-05** | **Medium** | `src/components/BookingModal.tsx`, `SalonApp.tsx` | **Stale Bookings State:** Added `onBookingCreated` callback from `BookingModal` to `SalonApp.refreshData()` so booking counts and chair occupancy update immediately after confirmation. | `[FIXED]` |
| **BUG-06** | **Medium** | `src/lib/mockStore.ts` | **Time Slot Minute Truncation:** Updated `getTimeSlots()` to compute total minutes (`openH * 60 + openM` to `closeH * 60 + closeM`) instead of truncating `:30` opening/closing offsets. | `[FIXED]` |
| **BUG-07** | **Medium** | `src/lib/utils.ts` & components | **Inconsistent `wa.me` Phone Formatting:** Added centralized `buildWhatsAppUrl(phone, text)` normalizing 10-digit Indian numbers to `91XXXXXXXXXX` across `BookingPass`, `WhiteLabelHeader`, `SalonApp`, `RetentionTab`, and `StockTab`. | `[FIXED]` |
| **BUG-08** | **Medium** | `src/components/admin/AdminPinGate.tsx` | **Keyboard & Mobile PIN Keypad:** Added auto-focused `<input type="tel" inputMode="numeric" pattern="[0-9]*" />` supporting physical `0–9`, `Backspace`, `Escape`, `Enter`, and native mobile numeric keypads alongside clickable buttons. | `[FIXED]` |
| **BUG-09** | **Medium** | `src/app/admin/page.tsx`, `src/app/super-admin/page.tsx` | **Light Enterprise SaaS & Keyboard Shortcuts:** Redesigned `/admin`, `/super-admin`, and PIN gates to light SaaS (`bg-slate-50`, `bg-white`, `border-slate-200`, `text-slate-900`) with `1–5`/`1–3` tab switching, `/` & `Ctrl+K` search focus, `N` quick walk-in, and `Shortcuts [?]` popover. | `[FIXED]` |
| **BUG-10** | **Medium** | `BookingModal`, `LoyaltyModal`, `LiveChairsModal`, `BookingsDeskModal`, `InstagramShowcase` | **Missing `Escape` Key Dismissal:** Added `keydown` `Escape` listeners to all modals and drawers. | `[FIXED]` |
| **BUG-11** | **Low** | `src/components/ServiceMenu.tsx`, `DemoRoleSwitcher.tsx` | **Mobile Floating Pill Overlap:** Repositioned `ServiceMenu` selected-items floating bar to `bottom-16 sm:bottom-5 right-4` so it never overlaps `DemoRoleSwitcher` (`left-4`) or the mobile bottom nav. | `[FIXED]` |
| **BUG-12** | **Low** | `src/app/admin/page.tsx`, `SmartQRKitTab.tsx` | **Print View Chrome Clutter:** Added `print:hidden` to admin header, KPI strip, tabs, mobile nav, and test buttons so "Print All QR Cards" prints clean QR cards only. | `[FIXED]` |
