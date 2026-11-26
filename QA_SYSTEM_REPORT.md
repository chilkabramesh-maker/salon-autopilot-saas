# A-to-Z System QA & Root-Cause Bug Report — WhiteLabel SalonOS

**Audit Scope:** Full-stack audit of `/`, `/?salon=<slug>`, `/?chair=1`, `/?mode=walkin`, `/admin`, `/admin?sa_access=1`, `/super-admin`, React hook ordering (#310), `localStorage` + Supabase persistence, and Desktop (`1440×900`) + Mobile (`390×844`) viewports.

---

## Numbered Issue Register (All Fixed)

| ID | Severity | File Path | Root Cause & Fix Summary | Status |
|---|---|---|---|---|
| **ISSUE-01** | **Critical** | `src/app/admin/page.tsx` | **Minified React Error #310:** Moved dynamic favicon `useEffect` above all early `return` statements (`!unlocked` and `subStatus.status === 'expired'`), ensuring unconditional hook execution on every render. | `[FIXED]` |
| **ISSUE-02** | **High** | `src/components/ErrorBoundary.tsx` | **Destructive Cache Reset:** Updated `handleResetCache` to clear only transient session keys (`salonos_super_admin_session`, `salonos_device_fingerprint_v1`) while preserving all saved client salons in `salon_white_label_state_v3`. | `[FIXED]` |
| **ISSUE-03** | **Critical** | `src/lib/mockStore.ts`, `src/lib/storage.ts`, `src/app/super-admin/page.tsx` | **Client Salon Persistence & Merge:** Merged seed salons + `localStorage` salons + Supabase salons by unique `slug` on load/fetch so created salons never disappear on reload, and added live `getCloudSyncStatus()` status pill (`Saved to Cloud & Vault` vs Local Vault fallback). | `[FIXED]` |
| **ISSUE-04** | **High** | `src/app/super-admin/page.tsx`, `src/lib/mockStore.ts`, `src/lib/storage.ts` | **Import Backup (.json) Restore:** Added `importFullBackupJson()` and an **"Import Backup (.json)"** restore button next to **"Export Full Backup (.json)"** in `/super-admin` Security & Backup tab. | `[FIXED]` |
| **ISSUE-05** | **Medium** | `SUPABASE_SCHEMA.sql` | **Permissive RLS Policies for Client Upserts:** Updated `salons`, `services`, and `staff` RLS policies to `for all using (true) with check (true)` so anon upserts from `/super-admin` and `/admin` succeed when Supabase keys are active. | `[FIXED]` |
| **ISSUE-06** | **Medium** | `src/app/admin/page.tsx` | **Hidden Tab Selection Fallback:** Added a `useEffect` at top of `AdminDashboardContent` to automatically fall back `activeTab` to `'floor'` if its feature flag is toggled OFF. | `[FIXED]` |
| **ISSUE-07** | **Low** | `src/components/SalonApp.tsx` | **Cross-Device URL Fallback Consistency:** Updated `SalonApp` mount sync to pass `fallbackParams` when either `name` or `city` is present in query parameters. | `[FIXED]` |
