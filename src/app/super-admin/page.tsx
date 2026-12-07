'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { Salon, SalonFeatureFlags, PlanTier, PlanBilling, InstagramReel, Service, ProductInventory, AutopilotLog, SuperAdminConfig, ArchitectSkin } from '@/types';
import { 
  getAllSalons, 
  createCustomSalon, 
  updateFeatureFlags, 
  updateSalonConfig,
  renewSalonSubscription,
  getInstagramReels,
  updateSalonReels,
  getSalonServices,
  getInventory,
  getSuperAdminConfig,
  updateSuperAdminConfig,
  getSuperAdminLogs,
  resetSalonOwnerPin,
  exportFullBackupJson,
  importFullBackupJson,
  getCloudSyncStatus,
  addBranchToBrand,
  updateBrandSubscription,
  deleteSalonBrand,
  deleteSalonBranch,
  syncBranchFull,
  cloneSalonBlueprint,
  bulkImportMenuAndStock
} from '@/lib/storage';
import { mockStore } from '@/lib/mockStore';
import { SEED_SALONS } from '@/lib/seedData';
import { REGIONAL_PRESETS } from '@/lib/regionalPresets';
import { LUXURY_SHADE_PALETTES } from '@/lib/palettes';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { normalizeSalon, PLAN_CATALOG, migratePlanTier, GLOBAL_COUNTRY_PRESETS, CountryPresetKey, getPlanAnnualLabel } from '@/lib/normalize';
import { detectCurrencyAndTaxFromText, DetectedCurrencyTax } from '@/utils/menuParser';
import type { AIGeneratedSalonDraft } from '@/app/api/super-admin/ai-generate-salon/route';
import { buildWhatsAppUrl, formatINR, formatISTDateTime, getISTDateString, getSubscriptionStatus } from '@/lib/utils';
import { AdminPinGate } from '@/components/admin/AdminPinGate';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LogoUploader, SalonMonogram } from '@/components/LogoUploader';
import { ThemeSwitcher } from '@/components/ThemeProvider';
import { ServiceManagerPanel } from '@/components/admin/ServiceManagerPanel';
import { StockTab } from '@/components/admin/StockTab';
import { BulkImporterPanel } from '@/components/BulkImporterPanel';
import { PineLabsConfigPanel } from '@/components/PineLabsConfigPanel';
import { UpiConfigPanel } from '@/components/UpiConfigPanel';
import { LookbookManager } from '@/components/LookbookManager';
import { ChairPhotoUploader } from '@/components/ChairPhotoUploader';
import { extractPaletteFromPhoto } from '@/utils/logoProcessor';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  Crown, 
  Rocket, 
  Globe, 
  Sparkles, 
  ExternalLink, 
  CheckCircle2, 
  Sliders, 
  Search, 
  Instagram, 
  Lock, 
  Save,
  ShieldCheck,
  Calendar,
  Keyboard,
  X,
  Copy,
  MessageCircle,
  Check,
  Download,
  Upload,
  KeyRound,
  Activity,
  Cloud,
  GitBranch,
  ChevronDown,
  ChevronUp,
  Plus,
  AlertTriangle,
  Trash2,
  Loader2,
  CopyPlus,
  Brain,
  Box,
  Camera,
  Clock,
  Percent
} from 'lucide-react';

const ACCENT_SWATCHES = [
  '#9333ea', // Royal Purple
  '#0284c7', // Vizag Ocean Blue
  '#be123c', // Crimson Rose
  '#0f766e', // Emerald Teal
  '#d97706', // Gold Amber
  '#4f46e5', // Indigo
];

const PLAN_TIERS: PlanTier[] = ['Autopilot Growth Partner', 'Brand Empire Partner'];

const TIER_STYLES: Record<PlanTier, string> = {
  'Autopilot Growth Partner': 'bg-amber-50 text-amber-800 border-amber-300',
  'Brand Empire Partner': 'bg-indigo-50 text-indigo-800 border-indigo-300',
};

const ARCHITECT_SKINS: { id: ArchitectSkin; label: string; subtitle: string; swatch: string }[] = [
  { id: 'editorial_vogue', label: 'Editorial Vogue Minimal', subtitle: 'Crisp alabaster & high-fashion typography', swatch: '#18181b' },
  { id: 'warm_atelier', label: 'Warm Atelier & Champagne', subtitle: 'Sunlit limestone & champagne accents', swatch: '#b45309' },
  { id: 'botanical_organic', label: 'Botanical Organic Spa', subtitle: 'Eucalyptus stone & serene wellness', swatch: '#0f766e' },
  { id: 'architectural_noir', label: 'Architectural Noir', subtitle: 'Obsidian monolith & gallery lighting', swatch: '#09090b' },
  { id: 'royal_bridal', label: 'Royal Bridal Couture', subtitle: 'Regal crimson, silk & 24K gold', swatch: '#9f1239' },
];

const AI_PIPELINE_STAGES = [
  'Live Business & Google Profile Research',
  'Logo Vision & Brand Palette Synthesis',
  'Smart Menu, Currency & Tax Localization',
  'Full-Stack Core & Leak Audit',
];

type SuperTab = 'pitch' | 'salons' | 'seo' | 'security';

function SuperAdminContent() {
  const [unlocked, setUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<SuperTab>('pitch');
  const [showShortcuts, setShowShortcuts] = useState(false);

  const pitchInputRef = useRef<HTMLInputElement>(null);

  const [salons, setSalons] = useState<Salon[]>([]);
  const [saConfig, setSaConfig] = useState<SuperAdminConfig>({
    super_admin_phone: '9876543210',
    super_admin_pin: '9999',
  });
  const [saLogs, setSaLogs] = useState<AutopilotLog[]>([]);
  const [saProfileSaved, setSaProfileSaved] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const backupFileRef = useRef<HTMLInputElement>(null);
  const [selectedSeoSalonId, setSelectedSeoSalonId] = useState<string>('');
  const [seoForm, setSeoForm] = useState({
    meta_title: '',
    meta_description: '',
    google_review_url: '',
    agency_attribution: 'Autopilot System by Bravik Labs',
  });
  const [reelsForm, setReelsForm] = useState<InstagramReel[]>([]);
  const [seoSaved, setSeoSaved] = useState(false);

  // Pitch Mode Form
  const [pitchName, setPitchName] = useState('');
  const [pitchCity, setPitchCity] = useState('');
  const [pitchWa, setPitchWa] = useState('');
  const [pitchOwnerWa, setPitchOwnerWa] = useState('');
  const [pitchGoogleMapsUrl, setPitchGoogleMapsUrl] = useState('');
  const [pitchNormalChairUrl, setPitchNormalChairUrl] = useState('');
  const [pitchVipChairUrl, setPitchVipChairUrl] = useState('');
  const [pitchChairs, setPitchChairs] = useState(6);
  const [pitchColor, setPitchColor] = useState('#18181b');
  const [pitchSecondaryColor, setPitchSecondaryColor] = useState('#d4af37');
  const [pitchShadePalette, setPitchShadePalette] = useState('obsidian-gold');
  const [pitchLaunchMode, setPitchLaunchMode] = useState<'demo' | 'production'>('demo');
  const [pitchCustomDomain, setPitchCustomDomain] = useState('');
  const [pitchExpiryDate, setPitchExpiryDate] = useState('');
  const [pitchServicesOverride, setPitchServicesOverride] = useState<Omit<Service, 'id' | 'salon_id'>[]>([]);
  const [pitchInventoryOverride, setPitchInventoryOverride] = useState<Omit<ProductInventory, 'id' | 'salon_id'>[]>([]);
  const [pitchPineLabs, setPitchPineLabs] = useState<Partial<Salon>>({
    pinelabs_enabled: false,
    pinelabs_payment_mode: 'pay_at_salon',
    pinelabs_advance_type: 'flat',
    pinelabs_advance_amount: 199,
    pinelabs_fee_rule: 'absorb',
  });
  const [pitchLogoUrl, setPitchLogoUrl] = useState('');
  const [pitchLogoIsDarkInk, setPitchLogoIsDarkInk] = useState(false);
  const [pitchPwaIconUrl, setPitchPwaIconUrl] = useState('');
  const [pitchBlendWhite, setPitchBlendWhite] = useState(true);
  const [pitchStorefrontMode, setPitchStorefrontMode] = useState<'editorial_2d' | 'spatial_3d'>('editorial_2d');
  const [pitchArchitectSkin, setPitchArchitectSkin] = useState<ArchitectSkin>('editorial_vogue');
  const [pitchInteriorPhotoUrl, setPitchInteriorPhotoUrl] = useState('');
  const [pitchMemberDiscount, setPitchMemberDiscount] = useState(0);
  const [pitchGstPercent, setPitchGstPercent] = useState(0);
  const [pitchOpeningTime, setPitchOpeningTime] = useState('09:30');
  const [pitchClosingTime, setPitchClosingTime] = useState('21:00');
  const [pitchWeeklyOff, setPitchWeeklyOff] = useState('');
  const [pitchAddress, setPitchAddress] = useState('');
  const [pitchBranchEmail, setPitchBranchEmail] = useState('');
  const [aiBrief, setAiBrief] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiStage, setAiStage] = useState<number>(0);
  const [aiArchitectMessage, setAiArchitectMessage] = useState('');
  const [aiDraft, setAiDraft] = useState<AIGeneratedSalonDraft | null>(null);
  const [aiRefinePrompt, setAiRefinePrompt] = useState('');
  const [isRefiningAi, setIsRefiningAi] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [pitchTagline, setPitchTagline] = useState('');
  const [pitchBranchLabel, setPitchBranchLabel] = useState('');
  const [pitchGoogleRating, setPitchGoogleRating] = useState(4.9);
  const [pitchGoogleReviewsCount, setPitchGoogleReviewsCount] = useState(0);
  const [isExtractingInterior, setIsExtractingInterior] = useState(false);
  const [pitchCountry, setPitchCountry] = useState<CountryPresetKey>('IN');
  const [pitchCurrencyOverride, setPitchCurrencyOverride] = useState<DetectedCurrencyTax | null>(null);
  const [pitchNormalChairs, setPitchNormalChairs] = useState(6);
  const [pitchVipChairs, setPitchVipChairs] = useState(1);
  const [pitchVipLabel, setPitchVipLabel] = useState('VIP Chair');
  const [pitchVipSurcharge, setPitchVipSurcharge] = useState(200);
  const [pitchPlanTier, setPitchPlanTier] = useState<PlanTier>('Autopilot Growth Partner');
  const [pitchBilling, setPitchBilling] = useState<PlanBilling>('Yearly');
  const [pitchAmount, setPitchAmount] = useState<number>(PLAN_CATALOG['Autopilot Growth Partner'].prices.Yearly);
  const [isLaunchingDemo, setIsLaunchingDemo] = useState(false);
  const [launchedSalon, setLaunchedSalon] = useState<Salon | null>(null);
  const [copiedDemoLink, setCopiedDemoLink] = useState(false);
  const [copiedVaultId, setCopiedVaultId] = useState<string | null>(null);
  const [liveOrigin, setLiveOrigin] = useState('https://salon-autopilot-saas.vercel.app');

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = 'Bravik Labs — Super-Admin Master HQ | Salon Autopilot OS';
    }
    if (typeof window !== 'undefined') {
      setLiveOrigin(window.location.origin);
    }
  }, []);

  // Per-salon Menu/Stock/Logo Customizer
  const [customizingSalonId, setCustomizingSalonId] = useState<string | null>(null);
  const [customServices, setCustomServices] = useState<Service[]>([]);
  const [customInventory, setCustomInventory] = useState<ProductInventory[]>([]);
  const [branchSyncMsg, setBranchSyncMsg] = useState('');
  const [isSyncingBranch, setIsSyncingBranch] = useState(false);

  // Parent Brand -> Multi-Branch Tree State
  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>({});
  const [addBranchTarget, setAddBranchTarget] = useState<Salon | null>(null);
  const [branchLabelInput, setBranchLabelInput] = useState('');
  const [branchCityInput, setBranchCityInput] = useState('');
  const [branchAddressInput, setBranchAddressInput] = useState('');
  const [branchChairsInput, setBranchChairsInput] = useState(5);
  const [branchNormalChairsInput, setBranchNormalChairsInput] = useState(4);
  const [branchVipChairsInput, setBranchVipChairsInput] = useState(1);
  const [branchManagerWaInput, setBranchManagerWaInput] = useState('');
  const [branchOpeningInput, setBranchOpeningInput] = useState('09:30');
  const [branchClosingInput, setBranchClosingInput] = useState('21:00');
  const [branchWeeklyOffInput, setBranchWeeklyOffInput] = useState('');
  const [branchMapsInput, setBranchMapsInput] = useState('');
  const [branchEmailInput, setBranchEmailInput] = useState('');
  const [branchCloneMenuInput, setBranchCloneMenuInput] = useState(true);
  const [branchPinInput, setBranchPinInput] = useState('1234');
  const [upgradePrompt, setUpgradePrompt] = useState<{
    brandId: string;
    nextTier: PlanTier;
    reason: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'brand'; brandId: string; name: string; branchCount: number }
    | { type: 'branch'; branchId: string; name: string }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCustomizationForSalon = async (salonId: string) => {
    const [srv, inv] = await Promise.all([
      getSalonServices(salonId),
      getInventory(salonId),
    ]);
    setCustomServices(srv);
    setCustomInventory(inv);
  };

  const handleSaveAndSyncCustomizer = async (branch: Salon) => {
    setIsSyncingBranch(true);
    setBranchSyncMsg('Saving to Cloud...');
    try {
      const currentServices = customServices.length > 0 ? customServices : mockStore.getServices(branch.id);
      const currentInventory = customInventory.length > 0 ? customInventory : mockStore.getInventory(branch.id);
      const currentStaff = mockStore.getStaff(branch.id);

      const syncRes = await syncBranchFull({
        salonId: branch.id,
        services: currentServices,
        inventory: currentInventory,
        staff: currentStaff,
        updates: {
          normal_chairs_count: branch.normal_chairs_count,
          vip_chairs_count: branch.vip_chairs_count,
          vip_chair_label: branch.vip_chair_label,
          vip_chair_surcharge: branch.vip_chair_surcharge,
          total_chairs: (branch.normal_chairs_count || 5) + (branch.vip_chairs_count || 0),
          logo_url: branch.logo_url,
          logo_blend_white: branch.logo_blend_white,
          branch_manager_whatsapp: branch.branch_manager_whatsapp || branch.whatsapp_number,
          owner_whatsapp: branch.owner_whatsapp,
          google_maps_url: branch.google_maps_url,
          normal_chair_image_url: branch.normal_chair_image_url,
          vip_chair_image_url: branch.vip_chair_image_url,
          lookbook_json: branch.lookbook_json,
          hide_stock_lookbook: branch.hide_stock_lookbook,
          services_json: currentServices,
          inventory_json: currentInventory,
          staff_json: currentStaff,
        },
      });

      if (syncRes.ok) {
        setBranchSyncMsg('Saved & Synced Across All Devices ✓');
      } else {
        setBranchSyncMsg(syncRes.message || 'Saved to Local Vault (Cloud sync failed)');
      }
      await loadSalons();
      await loadCustomizationForSalon(branch.id);
    } catch (err) {
      setBranchSyncMsg(`Sync Error: ${(err as Error)?.message || 'Failed to sync'}`);
    } finally {
      setIsSyncingBranch(false);
      setTimeout(() => setBranchSyncMsg(''), 6000);
    }
  };

  const buildCrossDeviceQuery = (s: Salon) => {
    const params = new URLSearchParams({
      salon: s.slug,
      name: s.name,
      city: s.city,
      chairs: String(s.total_chairs),
      color: s.primary_color,
    });
    if (s.logo_url && s.logo_url.length < 2000) {
      params.set('logo', s.logo_url);
    }
    const bmwa = s.branch_manager_whatsapp || s.whatsapp_number;
    if (bmwa) params.set('bmwa', bmwa);
    if (s.google_maps_url) params.set('maps', s.google_maps_url);
    return `?${params.toString()}`;
  };

  const getFullDemoUrl = (s: Salon) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/${buildCrossDeviceQuery(s)}`;
  };

  const handleCopyDemoLink = async (s: Salon) => {
    const url = getFullDemoUrl(s);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedDemoLink(true);
      setTimeout(() => setCopiedDemoLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const loadSalons = async () => {
    const [list, cfg, auditLogs] = await Promise.all([
      getAllSalons(),
      getSuperAdminConfig(),
      getSuperAdminLogs(),
    ]);
    const normalized = list.map((s) => normalizeSalon(s));
    setSalons(normalized);
    setSaConfig(cfg);
    setSaLogs(auditLogs);
    if (normalized.length > 0 && !selectedSeoSalonId) {
      selectSalonForSeo(normalized[0]);
    }
  };

  useEffect(() => {
    getSuperAdminConfig().then(setSaConfig);
  }, []);

  useEffect(() => {
    if (unlocked) {
      try {
        sessionStorage.setItem('salonos_super_admin_session', '1');
      } catch {
        // ignore
      }
      loadSalons();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  // Keyboard-first shortcuts
  useEffect(() => {
    if (!unlocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (showShortcuts) {
          setShowShortcuts(false);
          return;
        }
        if (isTyping) {
          (target as HTMLInputElement).blur();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('pitch');
        setTimeout(() => pitchInputRef.current?.focus(), 50);
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        setActiveTab('pitch');
        setTimeout(() => pitchInputRef.current?.focus(), 50);
      } else if (e.key === '1') {
        setActiveTab('pitch');
      } else if (e.key === '2') {
        setActiveTab('salons');
      } else if (e.key === '3') {
        setActiveTab('seo');
      } else if (e.key === '4') {
        setActiveTab('security');
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [unlocked, showShortcuts]);

  const selectSalonForSeo = async (s: Salon) => {
    setSelectedSeoSalonId(s.id);
    setSeoForm({
      meta_title: s.meta_title || `${s.name} | ${s.city}`,
      meta_description: s.meta_description || s.tagline,
      google_review_url: s.google_review_url || '',
      agency_attribution: s.agency_attribution || 'Autopilot System by Bravik Labs',
    });
    const r = await getInstagramReels(s.id);
    setReelsForm(r);
  };

  const handleCityPreset = (cityKey: string) => {
    setPitchCity(cityKey);
    const preset = REGIONAL_PRESETS[cityKey];
    if (preset) {
      setPitchColor(preset.defaultColor);
    }
  };

  const applyAiDraftToForm = (d: AIGeneratedSalonDraft) => {
    setAiDraft(d);
    if (d.official_name) setPitchName(d.official_name);
    if (d.city) setPitchCity(d.city);
    if (d.full_street_address) setPitchAddress(d.full_street_address);
    if (d.tagline) setPitchTagline(d.tagline);
    if (d.branch_label) setPitchBranchLabel(d.branch_label);
    if (typeof d.google_rating === 'number') setPitchGoogleRating(d.google_rating);
    if (typeof d.google_reviews_count === 'number') setPitchGoogleReviewsCount(d.google_reviews_count);
    if (d.country_code) setPitchCountry(d.country_code as CountryPresetKey);
    setPitchCurrencyOverride({
      currency_code: d.currency_code,
      currency_symbol: d.currency_symbol,
      country_code: d.country_code,
      tax_label: d.tax_label,
      gst_percent: d.gst_percent,
    });
    if (d.whatsapp_number) setPitchWa(d.whatsapp_number);
    if (d.opening_time) setPitchOpeningTime(d.opening_time);
    if (d.closing_time) setPitchClosingTime(d.closing_time);
    setPitchWeeklyOff(d.weekly_off_day || '');
    setPitchNormalChairs(d.normal_chairs_count);
    setPitchVipChairs(d.vip_chairs_count);
    setPitchVipLabel(d.vip_chair_label || 'VIP Suite');
    setPitchVipSurcharge(d.vip_chair_surcharge ?? 200);
    setPitchMemberDiscount(d.member_discount_percent ?? 0);
    setPitchGstPercent(d.gst_percent ?? 0);
    if (d.primary_color) setPitchColor(d.primary_color);
    if (d.secondary_color) setPitchSecondaryColor(d.secondary_color);
    if (d.shade_palette) setPitchShadePalette(d.shade_palette);
    if (d.architect_skin) setPitchArchitectSkin(d.architect_skin);
  };

  const handleRunAiArchitect = async () => {
    if (!aiBrief.trim() || isGeneratingAi) return;
    setIsGeneratingAi(true);
    setAiArchitectMessage('');
    setAiStage(1);
    const stageTimer = setInterval(() => {
      setAiStage((prev) => (prev < 4 ? prev + 1 : prev));
    }, 650);
    try {
      const parsedSummary =
        pitchServicesOverride.length > 0
          ? {
              count: pitchServicesOverride.length,
              categories: Array.from(new Set(pitchServicesOverride.map((s) => s.category))).slice(0, 10),
              currency_code: pitchCurrencyOverride?.currency_code,
              currency_symbol: pitchCurrencyOverride?.currency_symbol,
              tax_label: pitchCurrencyOverride?.tax_label,
              gst_percent: pitchGstPercent,
            }
          : undefined;

      const res = await fetch('/api/super-admin/ai-generate-salon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: aiBrief.trim(),
          logoColors: pitchLogoUrl ? { primary: pitchColor, secondary: pitchSecondaryColor } : undefined,
          parsedMenuSummary: parsedSummary,
        }),
      });
      const data = await res.json();
      if (data?.ok && data?.draft) {
        const d: AIGeneratedSalonDraft = data.draft;
        applyAiDraftToForm(d);
        setAiStage(5);
        const engineLabel =
          d.engine === 'gemini-search' ? 'Gemini + Google Search' : d.engine === 'gemini' ? 'Gemini AI' : 'Global Research Engine';
        setAiArchitectMessage(
          `[${engineLabel}] Researched ${d.official_name} (${d.city}, ${d.currency_code} • ${d.tax_label}) • ${d.normal_chairs_count} Styling + ${d.vip_chairs_count} VIP • Leak Audit Passed ✓`
        );
      }
    } catch {
      setAiStage(0);
      setAiArchitectMessage('AI Research could not parse brief — please fill fields below.');
    } finally {
      clearInterval(stageTimer);
      setIsGeneratingAi(false);
    }
  };

  const handleRefineAiDraft = async () => {
    if (!aiRefinePrompt.trim() || !aiDraft || isRefiningAi) return;
    setIsRefiningAi(true);
    try {
      const res = await fetch('/api/super-admin/ai-generate-salon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: aiBrief.trim() || aiDraft.official_name,
          refinePrompt: aiRefinePrompt.trim(),
          currentDraft: aiDraft,
        }),
      });
      const data = await res.json();
      if (data?.ok && data?.draft) {
        applyAiDraftToForm(data.draft);
        setAiRefinePrompt('');
        setAiArchitectMessage(`Refined draft: ${data.draft.normal_chairs_count} Styling + ${data.draft.vip_chairs_count} VIP • ${data.draft.currency_code}`);
      }
    } finally {
      setIsRefiningAi(false);
    }
  };

  const handleInteriorPhotoUpload = async (file: File) => {
    setIsExtractingInterior(true);
    try {
      const res = await extractPaletteFromPhoto(file);
      setPitchInteriorPhotoUrl(res.dataUrl);
      setPitchColor(res.primary);
      setPitchSecondaryColor(res.secondary);
      setPitchShadePalette(res.paletteId);
      setPitchStorefrontMode('spatial_3d');
      setAiArchitectMessage(`Extracted ${res.paletteName} palette from interior photo & enabled 3D Spatial Storefront!`);
    } catch {
      // ignore
    } finally {
      setIsExtractingInterior(false);
    }
  };

  const handleLaunchDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitchName.trim() || isLaunchingDemo) return;
    setIsLaunchingDemo(true);
    try {
      const cp = GLOBAL_COUNTRY_PRESETS[pitchCountry];
      const created = await createCustomSalon({
        name: pitchName.trim(),
        city: pitchCity,
        whatsapp_number: pitchWa,
        branch_manager_whatsapp: pitchWa,
        owner_whatsapp: pitchOwnerWa.trim() || undefined,
        google_maps_url: pitchGoogleMapsUrl.trim() || undefined,
        normal_chair_image_url: pitchNormalChairUrl || undefined,
        vip_chair_image_url: pitchVipChairUrl || undefined,
        total_chairs: pitchNormalChairs + pitchVipChairs,
        normal_chairs_count: pitchNormalChairs,
        vip_chairs_count: pitchVipChairs,
        vip_chair_label: pitchVipLabel.trim() || 'VIP Chair',
        vip_chair_surcharge: pitchVipSurcharge,
        country_code: pitchCurrencyOverride?.country_code || cp.country_code,
        currency_code: pitchCurrencyOverride?.currency_code || cp.currency_code,
        currency_symbol: pitchCurrencyOverride?.currency_symbol || cp.currency_symbol,
        calling_code: cp.calling_code,
        timezone: cp.timezone,
        tax_label: pitchCurrencyOverride?.tax_label || cp.tax_label,
        gst_percent: pitchGstPercent,
        min_loyalty_bill_inr: cp.min_loyalty_spend,
        primary_color: pitchColor,
        secondary_color: pitchSecondaryColor,
        shade_palette: pitchShadePalette,
        launch_mode: pitchLaunchMode,
        custom_domain: pitchCustomDomain.trim() || undefined,
        subscription_expires_at: pitchExpiryDate || undefined,
        pinelabs_enabled: pitchPineLabs.pinelabs_enabled,
        pinelabs_payment_mode: pitchPineLabs.pinelabs_payment_mode,
        pinelabs_advance_type: pitchPineLabs.pinelabs_advance_type,
        pinelabs_advance_amount: pitchPineLabs.pinelabs_advance_amount,
        pinelabs_fee_rule: pitchPineLabs.pinelabs_fee_rule,
        pinelabs_merchant_id: pitchPineLabs.pinelabs_merchant_id,
        pinelabs_client_id: pitchPineLabs.pinelabs_client_id,
        upi_id: pitchPineLabs.upi_id,
        upi_payee_name: pitchPineLabs.upi_payee_name,
        services_override: pitchServicesOverride.length > 0 ? pitchServicesOverride : undefined,
        inventory_override: pitchInventoryOverride.length > 0 ? pitchInventoryOverride : undefined,
        logo_url: pitchLogoUrl,
        logo_is_dark_ink: pitchLogoIsDarkInk,
        pwa_icon_url: pitchPwaIconUrl || undefined,
        storefront_mode: pitchStorefrontMode,
        architect_skin: pitchArchitectSkin,
        interior_photo_url: pitchInteriorPhotoUrl || undefined,
        member_discount_percent: pitchMemberDiscount,
        opening_time: pitchOpeningTime,
        closing_time: pitchClosingTime,
        weekly_off_day: pitchWeeklyOff,
        address: pitchAddress.trim() || undefined,
        tagline: pitchTagline.trim() || undefined,
        branch_label: pitchBranchLabel.trim() || undefined,
        google_rating: pitchGoogleRating,
        google_reviews_count: pitchGoogleReviewsCount,
        branch_email: pitchBranchEmail.trim() || undefined,
        plan_tier: pitchPlanTier,
        plan_billing: pitchBilling,
        plan_amount: pitchAmount,
        feature_flags: PLAN_CATALOG[pitchPlanTier].features,
      });
      setLaunchedSalon(created);
      await loadSalons();
      selectSalonForSeo(created);
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.5 } });
      } catch {
        // ignore
      }
    } catch (err: unknown) {
      console.error('Failed to create custom salon demo:', err);
      alert(`Error launching salon demo: ${(err as Error)?.message || 'Please check storage and try again'}`);
    } finally {
      setIsLaunchingDemo(false);
    }
  };

  const handleQuickGlobalDemo = async (country: CountryPresetKey, demoName: string, city: string) => {
    if (isLaunchingDemo) return;
    setIsLaunchingDemo(true);
    try {
      const cp = GLOBAL_COUNTRY_PRESETS[country];
      setPitchCountry(country);
      setPitchName(demoName);
      setPitchCity(city);
      setPitchWa(cp.sample_phone);
      const created = await createCustomSalon({
        name: demoName,
        city,
        whatsapp_number: cp.sample_phone,
        total_chairs: pitchNormalChairs + pitchVipChairs,
        normal_chairs_count: pitchNormalChairs,
        vip_chairs_count: pitchVipChairs,
        vip_chair_label: pitchVipLabel.trim() || 'VIP Chair',
        vip_chair_surcharge: pitchVipSurcharge,
        country_code: pitchCurrencyOverride?.country_code || cp.country_code,
        currency_code: pitchCurrencyOverride?.currency_code || cp.currency_code,
        currency_symbol: pitchCurrencyOverride?.currency_symbol || cp.currency_symbol,
        calling_code: cp.calling_code,
        timezone: cp.timezone,
        tax_label: pitchCurrencyOverride?.tax_label || cp.tax_label,
        gst_percent: pitchGstPercent,
        min_loyalty_bill_inr: cp.min_loyalty_spend,
        primary_color: pitchColor,
        secondary_color: pitchSecondaryColor,
        shade_palette: pitchShadePalette,
        launch_mode: pitchLaunchMode,
        custom_domain: pitchCustomDomain.trim() || undefined,
        subscription_expires_at: pitchExpiryDate || undefined,
        pinelabs_enabled: pitchPineLabs.pinelabs_enabled,
        pinelabs_payment_mode: pitchPineLabs.pinelabs_payment_mode,
        pinelabs_advance_type: pitchPineLabs.pinelabs_advance_type,
        pinelabs_advance_amount: pitchPineLabs.pinelabs_advance_amount,
        pinelabs_fee_rule: pitchPineLabs.pinelabs_fee_rule,
        pinelabs_merchant_id: pitchPineLabs.pinelabs_merchant_id,
        pinelabs_client_id: pitchPineLabs.pinelabs_client_id,
        upi_id: pitchPineLabs.upi_id,
        upi_payee_name: pitchPineLabs.upi_payee_name,
        services_override: pitchServicesOverride.length > 0 ? pitchServicesOverride : undefined,
        inventory_override: pitchInventoryOverride.length > 0 ? pitchInventoryOverride : undefined,
        logo_url: pitchLogoUrl,
        logo_is_dark_ink: pitchLogoIsDarkInk,
        pwa_icon_url: pitchPwaIconUrl || undefined,
        storefront_mode: pitchStorefrontMode,
        architect_skin: pitchArchitectSkin,
        interior_photo_url: pitchInteriorPhotoUrl || undefined,
        member_discount_percent: pitchMemberDiscount,
        opening_time: pitchOpeningTime,
        closing_time: pitchClosingTime,
        weekly_off_day: pitchWeeklyOff,
        address: pitchAddress.trim() || undefined,
        tagline: pitchTagline.trim() || undefined,
        branch_label: pitchBranchLabel.trim() || undefined,
        google_rating: pitchGoogleRating,
        google_reviews_count: pitchGoogleReviewsCount,
        branch_email: pitchBranchEmail.trim() || undefined,
        plan_tier: pitchPlanTier,
        plan_billing: pitchBilling,
        plan_amount: pitchAmount,
        feature_flags: PLAN_CATALOG[pitchPlanTier].features,
      });
      setLaunchedSalon(created);
      await loadSalons();
      selectSalonForSeo(created);
    } catch (err: unknown) {
      console.error('Failed to launch quick global demo:', err);
      alert(`Error launching global demo: ${(err as Error)?.message || 'Please check storage and try again'}`);
    } finally {
      setIsLaunchingDemo(false);
    }
  };

  const handleToggleFlag = async (
    salonId: string,
    key: keyof SalonFeatureFlags,
    val: boolean
  ) => {
    await updateFeatureFlags(salonId, { [key]: val });
    await loadSalons();
  };

  const handlePlanChange = async (brandId: string, plan_tier: PlanTier, billing: PlanBilling) => {
    const preset = PLAN_CATALOG[plan_tier];
    await updateBrandSubscription(brandId, {
      plan_tier,
      plan_amount: preset.prices[billing],
      feature_flags: preset.features,
    });
    await loadSalons();
  };

  const handleOpenAddBranch = (primarySalon: Salon, existingCount: number) => {
    const tier = migratePlanTier(primarySalon.plan_tier);
    const brandId = primarySalon.brand_id || primarySalon.id;
    if (tier === 'Autopilot Growth Partner' && existingCount >= 3) {
      setUpgradePrompt({
        brandId,
        nextTier: 'Brand Empire Partner',
        reason: 'Autopilot Growth Partner supports 1–3 Branches. Upgrade to Brand Empire Partner (₹64,999/yr) for 4+ branches.',
      });
      return;
    }
    setBranchLabelInput(`Branch ${existingCount + 1} • ${primarySalon.city}`);
    setBranchCityInput(primarySalon.city);
    setBranchAddressInput('');
    setBranchChairsInput(primarySalon.total_chairs || 5);
    setBranchNormalChairsInput(primarySalon.normal_chairs_count ?? 4);
    setBranchVipChairsInput(primarySalon.vip_chairs_count ?? 1);
    setBranchManagerWaInput(primarySalon.branch_manager_whatsapp || primarySalon.whatsapp_number || '');
    setBranchOpeningInput(primarySalon.opening_time || '09:30');
    setBranchClosingInput(primarySalon.closing_time || '21:00');
    setBranchWeeklyOffInput(primarySalon.weekly_off_day || '');
    setBranchMapsInput('');
    setBranchCloneMenuInput(true);
    setBranchPinInput('1234');
    setAddBranchTarget(primarySalon);
  };

  const handleConfirmAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addBranchTarget) return;
    try {
      const res = await addBranchToBrand(addBranchTarget.id, {
        branch_label: branchLabelInput.trim(),
        city: branchCityInput.trim() || addBranchTarget.city,
        address: branchAddressInput.trim(),
        total_chairs: branchNormalChairsInput + branchVipChairsInput,
        normal_chairs_count: branchNormalChairsInput,
        vip_chairs_count: branchVipChairsInput,
        branch_manager_whatsapp: branchManagerWaInput.trim(),
        whatsapp_number: branchManagerWaInput.trim(),
        opening_time: branchOpeningInput,
        closing_time: branchClosingInput,
        weekly_off_day: branchWeeklyOffInput,
        google_maps_url: branchMapsInput.trim() || undefined,
        branch_email: branchEmailInput.trim() || undefined,
        clone_parent_menu: branchCloneMenuInput,
        branch_pin: branchPinInput,
      });
      if (res.upgradeRequired) {
        const brandId = addBranchTarget.brand_id || addBranchTarget.id;
        setAddBranchTarget(null);
        setUpgradePrompt({ brandId, ...res.upgradeRequired });
        return;
      }
      const brandId = addBranchTarget.brand_id || addBranchTarget.id;
      setExpandedBrands((prev) => ({ ...prev, [brandId]: true }));
      setAddBranchTarget(null);
      await loadSalons();
    } catch (err: unknown) {
      console.error('Failed to add branch:', err);
      alert(`Error adding branch: ${(err as Error)?.message || 'Please try again'}`);
    }
  };

  const handleSaveSeo = async () => {
    if (!selectedSeoSalonId) return;
    await updateSalonConfig(selectedSeoSalonId, {
      meta_title: seoForm.meta_title,
      meta_description: seoForm.meta_description,
      google_review_url: seoForm.google_review_url,
      agency_attribution: seoForm.agency_attribution.trim() || 'Autopilot System by Bravik Labs',
    });
    if (reelsForm.length > 0) {
      await updateSalonReels(selectedSeoSalonId, reelsForm);
    }
    setSeoSaved(true);
    await loadSalons();
    setTimeout(() => setSeoSaved(false), 2500);
  };

  if (!unlocked) {
    return (
      <AdminPinGate
        salon={normalizeSalon({ ...SEED_SALONS[0], primary_color: '#6366f1' })}
        onUnlock={() => setUnlocked(true)}
        expectedPin={saConfig.super_admin_pin || '9999'}
        registeredPhone={saConfig.super_admin_phone || '9876543210'}
        onPinReset={async (newPin) => {
          const updated = await updateSuperAdminConfig({ super_admin_pin: newPin });
          setSaConfig(updated);
        }}
        title="Master Super-Admin"
        subtitle="Enter your 4-digit HQ PIN to access Master HQ"
        badgeText="Master HQ"
        isSuperAdmin
      />
    );
  }

  // Dynamic localization summary (neutral blank-slate default, no hardcoded city preset)
  const activeCurrencyCode = pitchCurrencyOverride?.currency_code || GLOBAL_COUNTRY_PRESETS[pitchCountry].currency_code;
  const activeTaxLabel = pitchCurrencyOverride?.tax_label || GLOBAL_COUNTRY_PRESETS[pitchCountry].tax_label;

  // Group salons into Parent Brand -> Branches tree
  const brandGroups = Object.values(
    salons.reduce<Record<string, { brandId: string; primary: Salon; branches: Salon[] }>>(
      (acc, s) => {
        const brandId = s.brand_id || s.id;
        if (!acc[brandId]) {
          acc[brandId] = { brandId, primary: s, branches: [s] };
        } else {
          acc[brandId].branches.push(s);
          acc[brandId].branches.sort((a, b) => (a.branch_number || 1) - (b.branch_number || 1));
          acc[brandId].primary = acc[brandId].branches[0];
        }
        return acc;
      },
      {}
    )
  );

  // Agency KPI Calculations (counted per Parent Brand)
  const activeSalonsCount = brandGroups.filter((g) => getSubscriptionStatus(g.primary).status !== 'expired').length;
  const pausedSalonsCount = brandGroups.length - activeSalonsCount;
  const recurringRevenue = brandGroups
    .filter((g) => getSubscriptionStatus(g.primary).status !== 'expired')
    .reduce((sum, g) => sum + (g.primary.plan_amount ?? 4999), 0);
  const actionNeededCount = brandGroups.filter((g) => {
    const st = getSubscriptionStatus(g.primary).status;
    return st === 'expiring_soon' || st === 'grace_buffer';
  }).length;

  const handleDownloadBackup = () => {
    const json = exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salonos-agency-backup-${getISTDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const SUPER_TABS: { id: SuperTab; hint: string; label: string; icon: React.ReactNode }[] = [
    { id: 'pitch', hint: '1', label: 'Pitch Mode Generator', icon: <Rocket className="w-4 h-4" /> },
    { id: 'salons', hint: '2', label: `Client Salons (${salons.length})`, icon: <Sliders className="w-4 h-4" /> },
    { id: 'seo', hint: '3', label: 'SEO & Social Control', icon: <Search className="w-4 h-4" /> },
    { id: 'security', hint: '4', label: 'Security & Backup', icon: <KeyRound className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24">
      {/* Light Enterprise Top HQ Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base text-slate-900">
                Bravik Labs • Super-Admin Master HQ
              </h1>
              <p className="text-[11px] text-slate-500">
                Salon Autopilot Multi-Tenant Control &amp; Pitch Engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            {/* Shortcuts [?] Pill */}
            <div className="relative hidden lg:block">
              <button
                onClick={() => setShowShortcuts(!showShortcuts)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Keyboard className="w-3.5 h-3.5 text-indigo-600" />
                <span>Shortcuts [?]</span>
              </button>

              {showShortcuts && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold text-slate-900 pb-1.5 border-b border-slate-100">
                    <span>Keyboard Shortcuts</span>
                    <button onClick={() => setShowShortcuts(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Switch Sections</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">1 – 3</kbd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Focus Pitch Input</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">/ or Ctrl+K</kbd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Close Popover</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">Esc</kbd>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span>Public Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              onClick={() => {
                try {
                  sessionStorage.removeItem('salonos_super_admin_session');
                } catch {
                  // ignore
                }
                setUnlocked(false);
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              title="Lock Super-Admin"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 4 Agency KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Active Salons
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold text-slate-900">{activeSalonsCount}</span>
              <span className="text-[11px] font-semibold text-slate-500">
                {pausedSalonsCount} Paused
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Recurring Revenue
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold text-emerald-700">{formatINR(recurringRevenue)}</span>
              <span className="text-[11px] font-semibold text-emerald-600">Active Plans</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Expiring / Buffer Alerts
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className={`text-2xl font-bold ${actionNeededCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                {actionNeededCount}
              </span>
              <span className="text-[11px] font-medium text-slate-500">Action Needed</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Cloud Sync Health
            </span>
            <div className="flex items-center justify-between mt-1.5">
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 ${
                isSupabaseConfigured && getCloudSyncStatus().ok
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                <Cloud className="w-3.5 h-3.5" />
                {getCloudSyncStatus().message}
              </span>
            </div>
          </div>
        </div>
        {/* Top Navigation Tabs (1-3) */}
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit overflow-x-auto max-w-full">
          {SUPER_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                <kbd
                  className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-mono ${
                    active ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.hint}
                </kbd>
              </button>
            );
          })}
        </div>

        {/* 1. INSTANT LIVE DEMO GENERATOR ("PITCH MODE") */}
        {activeTab === 'pitch' && (
          <section className="bg-white rounded-2xl p-5 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            {/* Embedded AI Salon Architect Brain */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-amber-50/40 border border-indigo-200/80 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                    <Brain className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">4-Stage Deep-Research AI Salon Website Generator</h3>
                    <p className="text-[11px] text-slate-600">
                      Enter Salon Name &amp; City (or Maps notes) + optional Logo &amp; Menu — auto-researches Google Profile, localizes currency/VAT, and provisions the full Salon Autopilot Core
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRunAiArchitect}
                  disabled={isGeneratingAi || !aiBrief.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  {isGeneratingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate AI Salon Website
                </button>
              </div>
              <textarea
                rows={2}
                value={aiBrief}
                onChange={(e) => setAiBrief(e.target.value)}
                placeholder="e.g. Shimmer and Shine Salon, Jumeirah, Dubai (or paste Google Business / Instagram notes)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-indigo-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {aiStage > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5 pt-1">
                  {AI_PIPELINE_STAGES.map((label, idx) => {
                    const stepNum = idx + 1;
                    const done = aiStage > stepNum || (aiStage === 5 && !isGeneratingAi);
                    const active = aiStage === stepNum && isGeneratingAi;
                    return (
                      <div
                        key={label}
                        className={`px-2.5 py-2 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5 transition-all ${
                          done
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : active
                            ? 'bg-indigo-600 border-indigo-600 text-white animate-pulse'
                            : 'bg-white/70 border-slate-200 text-slate-400'
                        }`}
                      >
                        {done ? <Check className="w-3 h-3 shrink-0" /> : <span className="font-mono">{stepNum}.</span>}
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {aiArchitectMessage && (
                <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  {aiArchitectMessage}
                </p>
              )}

              {/* Side-by-Side Live Preview & AI Refinement Chat */}
              {aiDraft && (
                <div className="mt-3 pt-3 border-t border-indigo-200/70 grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Live Dark Storefront Preview */}
                  <div className="lg:col-span-7 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        Live Storefront Preview ({aiDraft.currency_code} • {aiDraft.tax_label})
                      </span>
                      <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setPreviewViewport('desktop')}
                          className={`px-2 py-1 rounded ${previewViewport === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                        >
                          Desktop
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewViewport('mobile')}
                          className={`px-2 py-1 rounded ${previewViewport === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                        >
                          Mobile 390px
                        </button>
                      </div>
                    </div>
                    <div
                      className={`rounded-2xl bg-[#0B0D12] text-white border border-slate-800 overflow-hidden shadow-lg transition-all mx-auto ${
                        previewViewport === 'mobile' ? 'max-w-[360px]' : 'w-full'
                      }`}
                    >
                      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                        {pitchLogoUrl ? (
                          <SalonMonogram
                            salon={{
                              name: pitchName || aiDraft.official_name,
                              logo_url: pitchLogoUrl,
                              primary_color: pitchColor,
                              logo_blend_white: pitchBlendWhite,
                            }}
                            sizeClass="w-8 h-8"
                            logoHeightClass="h-8 w-auto max-w-[120px]"
                            onDarkBg
                          />
                        ) : (
                          <span className="font-bold text-xs text-white truncate">{aiDraft.official_name}</span>
                        )}
                        <span
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white"
                          style={{ backgroundColor: pitchColor || aiDraft.primary_color }}
                        >
                          Book Now
                        </span>
                      </div>
                      <div className="p-4 text-center space-y-2">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold">
                          <span>★ {aiDraft.google_rating}</span>
                          {aiDraft.google_reviews_count > 0 && <span>({aiDraft.google_reviews_count}+ reviews)</span>}
                          <span>• {aiDraft.branch_label}</span>
                        </div>
                        <h4 className="text-base font-extrabold text-white">{aiDraft.official_name}</h4>
                        <p className="text-xs text-slate-300">{aiDraft.tagline}</p>
                        <p className="text-[10px] text-slate-400">{aiDraft.full_street_address}</p>
                        <div className="pt-2 flex flex-wrap justify-center gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">
                            {aiDraft.normal_chairs_count} Styling + {aiDraft.vip_chairs_count} VIP
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                            {pitchServicesOverride.length > 0 ? `${pitchServicesOverride.length} Imported Services` : 'Ready for Menu'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* AI Refinement Chat & Publish */}
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-indigo-100 p-3.5 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block">
                        AI Refinement Chat &amp; Audit
                      </span>
                      <ul className="space-y-1 text-[11px] text-slate-600">
                        {aiDraft.research_notes.slice(-3).map((note, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={aiRefinePrompt}
                          onChange={(e) => setAiRefinePrompt(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleRefineAiDraft())}
                          placeholder="e.g. Set 8 regular + 2 VIP suites, gold theme"
                          className="flex-1 min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleRefineAiDraft}
                          disabled={isRefiningAi || !aiRefinePrompt.trim()}
                          className="min-h-[40px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold"
                        >
                          {isRefiningAi ? '...' : 'Refine'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleLaunchDemo(e as unknown as React.FormEvent)}
                        disabled={isLaunchingDemo || !pitchName.trim()}
                        className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Rocket className="w-4 h-4" />
                        <span>Publish Live Demo ({aiDraft.currency_code})</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 1-Click Quick Global Demo Generator Bar */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="font-bold text-slate-900 block">
                  1-Click Quick Global Demo Generator
                </span>
                <span className="text-[11px] text-slate-500">
                  Instantly create &amp; open a localized demo link with currency, calling code &amp; timezone
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickGlobalDemo('IN', 'Aura Luxe Hyderabad', 'Hyderabad')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-2xs"
                >
                  🇮🇳 India Salon Demo (₹)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickGlobalDemo('AE', 'Velvet Palm Dubai', 'Dubai')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-2xs"
                >
                  🇦🇪 Dubai UAE Salon Demo (AED)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickGlobalDemo('GB', 'Mayfair Mane London', 'London')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-2xs"
                >
                  🇬🇧 London UK Salon Demo (£)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickGlobalDemo('US', 'SoHo Glow Studio NYC', 'New York')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-2xs"
                >
                  🇺🇸 USA Salon Demo ($)
                </button>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="lg:w-5/12 space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold uppercase tracking-wider">
                  <Rocket className="w-3.5 h-3.5" />
                  Pitch Mode • Instant Demo Generator
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-slate-900">
                  Launch a Branded Salon Demo in 3 Seconds
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Configure your client&apos;s city, address, chairs, and custom service menu.
                </p>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-600 block">
                    Dynamic Localization Engine
                  </span>
                  <p className="text-slate-900 font-semibold">
                    {pitchCity.trim() ? `${pitchCity.trim()} • ${activeCurrencyCode} (${activeTaxLabel})` : `Global Ready • ${activeCurrencyCode} (${activeTaxLabel})`}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Auto-adapts city, currency, tax &amp; storefront copy from your salon brief or menu sheet
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleLaunchDemo}
                className="lg:w-7/12 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4"
              >
                {/* Mode Switch: Demo Pitch Mode vs. Live Production Client */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Factory Launch Mode
                    </span>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setPitchLaunchMode('demo')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          pitchLaunchMode === 'demo'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Demo Pitch Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => setPitchLaunchMode('production')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          pitchLaunchMode === 'production'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Live Production Client
                      </button>
                    </div>
                  </div>

                  {pitchLaunchMode === 'production' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Custom Domain (SSL Auto-Active)
                        </label>
                        <input
                          type="text"
                          value={pitchCustomDomain}
                          onChange={(e) => setPitchCustomDomain(e.target.value)}
                          placeholder="e.g. www.gresyasalon.in"
                          className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Subscription Expiry Date (3-day grace)
                        </label>
                        <input
                          type="date"
                          value={pitchExpiryDate}
                          onChange={(e) => setPitchExpiryDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Prospect Salon Name * (/)
                    </label>
                    <input
                      ref={pitchInputRef}
                      type="text"
                      required
                      value={pitchName}
                      onChange={(e) => setPitchName(e.target.value)}
                      placeholder="e.g. RV Salons"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-emerald-800 mb-1">
                      Branch Manager WhatsApp (Customer Bookings)
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={12}
                      value={pitchWa}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setPitchWa(digits);
                        const detected = detectCurrencyAndTaxFromText(`+${digits}`);
                        if (detected?.country_code) {
                          setPitchCountry(detected.country_code);
                          setPitchCurrencyOverride(detected);
                        }
                      }}
                      placeholder="e.g. 98XXXXXXXX (optional)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-indigo-800 mb-1">
                      Owner Private WhatsApp (Nightly Reports Only)
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={12}
                      value={pitchOwnerWa}
                      onChange={(e) => setPitchOwnerWa(e.target.value.replace(/\D/g, ''))}
                      placeholder="Optional private owner number"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-indigo-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Google Maps Location Pin URL
                    </label>
                    <input
                      type="url"
                      value={pitchGoogleMapsUrl}
                      onChange={(e) => setPitchGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/?q=..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Branch Street Address
                    </label>
                    <input
                      type="text"
                      value={pitchAddress}
                      onChange={(e) => setPitchAddress(e.target.value)}
                      placeholder="e.g. Road No. 12, Banjara Hills"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Branch Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={pitchBranchEmail}
                      onChange={(e) => setPitchBranchEmail(e.target.value)}
                      placeholder="e.g. hello@salon.in"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Salon City / Destination *
                    </label>
                    <input
                      type="text"
                      value={pitchCity}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPitchCity(val);
                        const detected = detectCurrencyAndTaxFromText(val);
                        if (detected?.country_code) {
                          setPitchCountry(detected.country_code);
                          setPitchCurrencyOverride(detected);
                        }
                      }}
                      placeholder="e.g. Dubai, London, New York, Mumbai"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Country / Currency Preset
                    </label>
                    <select
                      value={pitchCountry}
                      onChange={(e) => {
                        const c = e.target.value as CountryPresetKey;
                        setPitchCountry(c);
                        setPitchCurrencyOverride(null);
                        setPitchWa(GLOBAL_COUNTRY_PRESETS[c].sample_phone);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {Object.values(GLOBAL_COUNTRY_PRESETS).map((cp) => (
                        <option key={cp.country_code} value={cp.country_code}>
                          {cp.label} (+{cp.calling_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Normal Styling Chairs
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={pitchNormalChairs}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 5;
                        setPitchNormalChairs(val);
                        setPitchChairs(val + pitchVipChairs);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      VIP Chairs / Suites (0–10)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={pitchVipChairs}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                        setPitchVipChairs(val);
                        setPitchChairs(pitchNormalChairs + val);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      VIP Chair Label &amp; Surcharge ({GLOBAL_COUNTRY_PRESETS[pitchCountry].currency_symbol})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={pitchVipLabel}
                        onChange={(e) => setPitchVipLabel(e.target.value)}
                        placeholder="VIP Chair"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900"
                      />
                      <input
                        type="number"
                        min={0}
                        value={pitchVipSurcharge}
                        onChange={(e) => setPitchVipSurcharge(Number(e.target.value) || 0)}
                        className="w-20 px-2.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      8 Luxury Shade Palettes + Custom #HEX
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                      {LUXURY_SHADE_PALETTES.map((pal) => {
                        const isSel = pitchShadePalette === pal.id;
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => {
                              setPitchShadePalette(pal.id);
                              setPitchColor(pal.primary);
                              setPitchSecondaryColor(pal.secondary);
                            }}
                            className={`p-2 rounded-xl border text-left transition-all ${
                              isSel
                                ? 'border-slate-900 bg-white ring-2 ring-indigo-500 shadow-xs'
                                : 'border-slate-200 bg-white/80 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              <span
                                className="w-4 h-4 rounded-full border border-white shadow-xs"
                                style={{ backgroundColor: pal.primary }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-white shadow-xs"
                                style={{ backgroundColor: pal.secondary }}
                              />
                            </div>
                            <div className="text-[10px] font-bold text-slate-900 leading-tight">
                              {pal.name}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={pitchColor}
                        onChange={(e) => setPitchColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                      />
                      <input
                        type="text"
                        value={pitchColor}
                        onChange={(e) => setPitchColor(e.target.value)}
                        placeholder="#18181b"
                        className="w-28 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono font-bold text-slate-900"
                      />
                      <span className="text-[11px] text-slate-500">Custom #HEX Override</span>
                    </div>
                  </div>
                </div>

                {/* Plan Tier, Billing Cycle & Editable Price Preset */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Plan Tier
                    </label>
                    <select
                      value={pitchPlanTier}
                      onChange={(e) => {
                        const nextTier = e.target.value as PlanTier;
                        setPitchPlanTier(nextTier);
                        setPitchAmount(PLAN_CATALOG[nextTier].prices[pitchBilling]);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {PLAN_TIERS.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt} — {getPlanAnnualLabel(pt, GLOBAL_COUNTRY_PRESETS[pitchCountry].currency_code)} ({PLAN_CATALOG[pt].branchLimit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Billing Cycle
                    </label>
                    <select
                      value={pitchBilling}
                      onChange={(e) => {
                        const nextBilling = e.target.value as PlanBilling;
                        setPitchBilling(nextBilling);
                        setPitchAmount(PLAN_CATALOG[pitchPlanTier].prices[nextBilling]);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {(['Monthly', 'Quarterly', 'Yearly'] as PlanBilling[]).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Closing Price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pitchAmount}
                      onChange={(e) => setPitchAmount(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <LogoUploader
                  logoUrl={pitchLogoUrl}
                  salonName={pitchName}
                  primaryColor={pitchColor}
                  blendWhite={pitchBlendWhite}
                  onToggleBlendWhite={setPitchBlendWhite}
                  onChange={(url, meta) => {
                    setPitchLogoUrl(url);
                    if (meta) {
                      setPitchLogoIsDarkInk(Boolean(meta.isDarkInk));
                      setPitchPwaIconUrl(meta.pwaIconUrl || '');
                    }
                    if (url && typeof window !== 'undefined') {
                      const img = new Image();
                      if (!url.startsWith('data:') && !url.startsWith('blob:')) img.crossOrigin = 'anonymous';
                      img.onload = () => {
                        try {
                          const c = document.createElement('canvas');
                          c.width = 64;
                          c.height = 64;
                          const ctx = c.getContext('2d');
                          if (!ctx) return;
                          ctx.drawImage(img, 0, 0, 64, 64);
                          const d = ctx.getImageData(0, 0, 64, 64).data;
                          let bestR = 212;
                          let bestG = 175;
                          let bestB = 55;
                          let bestScore = 0;
                          for (let i = 0; i < d.length; i += 4) {
                            if (d[i + 3] < 120) continue;
                            const r = d[i], g = d[i + 1], b = d[i + 2];
                            const max = Math.max(r, g, b), min = Math.min(r, g, b);
                            const sat = max === 0 ? 0 : (max - min) / max;
                            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                            if (sat > 0.35 && lum > 35 && lum < 225) {
                              const score = sat * (1 - Math.abs(lum - 135) / 150);
                              if (score > bestScore) {
                                bestScore = score;
                                bestR = r; bestG = g; bestB = b;
                              }
                            }
                          }
                          const toHex = (n: number) => n.toString(16).padStart(2, '0');
                          setPitchColor(`#${toHex(bestR)}${toHex(bestG)}${toHex(bestB)}`);
                        } catch {
                          // CORS fallback: keep current palette accent
                        }
                      };
                      img.src = url;
                    }
                  }}
                  compact
                />

                {/* 1-Photo 3D Spatial Storefront & Pricing Rules */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Box className="w-4 h-4 text-indigo-600" />
                      <span>Storefront Architecture &amp; 1-Photo 3D Studio</span>
                    </div>
                    <div className="flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setPitchStorefrontMode('editorial_2d')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          pitchStorefrontMode === 'editorial_2d'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Editorial Luxury (2D)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPitchStorefrontMode('spatial_3d')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          pitchStorefrontMode === 'spatial_3d'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        3D Spatial Interactive
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ARCHITECT_SKINS.map((skin) => (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => setPitchArchitectSkin(skin.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-all ${
                          pitchArchitectSkin === skin.id
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                        }`}
                        title={skin.subtitle}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/40"
                          style={{ backgroundColor: skin.swatch }}
                        />
                        <span>{skin.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-[11px] font-bold text-slate-700 cursor-pointer">
                      {isExtractingInterior ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5 text-indigo-600" />}
                      <span>{pitchInteriorPhotoUrl ? 'Change Interior Photo (Auto-Theme + 3D)' : 'Upload 1 Interior Photo -> Auto 3D Theme'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleInteriorPhotoUpload(f);
                        }}
                      />
                    </label>
                    {pitchInteriorPhotoUrl && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Interior 3D backdrop &amp; palette active
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Member Discount (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={pitchMemberDiscount}
                        onChange={(e) => setPitchMemberDiscount(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Tax / GST (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={pitchGstPercent}
                        onChange={(e) => setPitchGstPercent(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Opens</label>
                      <input
                        type="time"
                        value={pitchOpeningTime}
                        onChange={(e) => setPitchOpeningTime(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Closes</label>
                      <input
                        type="time"
                        value={pitchClosingTime}
                        onChange={(e) => setPitchClosingTime(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Weekly Off</label>
                      <input
                        type="text"
                        placeholder="e.g. Tuesday"
                        value={pitchWeeklyOff}
                        onChange={(e) => setPitchWeeklyOff(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <ChairPhotoUploader
                  normalChairUrl={pitchNormalChairUrl}
                  vipChairUrl={pitchVipChairUrl}
                  vipLabel={pitchVipLabel || 'VIP Chair'}
                  onChangeNormal={setPitchNormalChairUrl}
                  onChangeVip={setPitchVipChairUrl}
                />

                <BulkImporterPanel
                  onApplyImport={(srv, stk, _replace, starterPaletteId, rules) => {
                    setPitchServicesOverride(srv);
                    setPitchInventoryOverride(stk);
                    if (rules?.memberDiscountPercent !== undefined) setPitchMemberDiscount(rules.memberDiscountPercent);
                    if (rules?.gstPercent !== undefined) setPitchGstPercent(rules.gstPercent);
                    if (rules?.detectedCurrency) {
                      setPitchCurrencyOverride(rules.detectedCurrency);
                      if (rules.detectedCurrency.country_code) {
                        setPitchCountry(rules.detectedCurrency.country_code);
                      }
                      if (rules.detectedCurrency.gst_percent !== undefined) {
                        setPitchGstPercent(rules.detectedCurrency.gst_percent);
                      }
                    }
                    if (starterPaletteId) {
                      const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === starterPaletteId);
                      if (pal) {
                        setPitchShadePalette(pal.id);
                        setPitchColor(pal.primary);
                        setPitchSecondaryColor(pal.secondary);
                      }
                    }
                  }}
                />

                <PineLabsConfigPanel
                  salon={pitchPineLabs}
                  originUrl={liveOrigin}
                  onChange={(upd) => setPitchPineLabs((prev) => ({ ...prev, ...upd }))}
                />

                <UpiConfigPanel
                  upiId={pitchPineLabs.upi_id || ''}
                  upiPayeeName={pitchPineLabs.upi_payee_name || ''}
                  defaultPayeeName={pitchName}
                  onChange={(upd) => setPitchPineLabs((prev) => ({ ...prev, ...upd }))}
                />

                <motion.button
                  whileHover={{ scale: isLaunchingDemo ? 1 : 1.01 }}
                  whileTap={{ scale: isLaunchingDemo ? 1 : 0.98 }}
                  type="submit"
                  disabled={isLaunchingDemo}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLaunchingDemo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Launching Demo &amp; Cloud Sync...</span>
                    </>
                  ) : (
                    <>
                      <Rocket className="w-4 h-4" />
                      <span>Launch Custom Salon Demo</span>
                    </>
                  )}
                </motion.button>

                {launchedSalon && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                        <div>
                          <span className="font-bold text-slate-900 block">
                            Live Cross-Device Demo Ready: {launchedSalon.name} ({launchedSalon.city})
                          </span>
                          <span className="text-emerald-700 text-[11px] font-mono break-all">
                            /{buildCrossDeviceQuery(launchedSalon)}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('salons');
                            setExpandedBrands((prev) => ({
                              ...prev,
                              [launchedSalon.brand_id || launchedSalon.id]: true,
                            }));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>View in Client Salons</span>
                        </button>
                        <Link
                          href={`/${buildCrossDeviceQuery(launchedSalon)}`}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <span>Open Public Site</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <Link
                          href={`/admin${buildCrossDeviceQuery(launchedSalon)}`}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <span>Open /admin</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70">
                      <button
                        type="button"
                        onClick={() => handleCopyDemoLink(launchedSalon)}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-emerald-300 text-xs font-semibold flex items-center gap-1.5"
                      >
                        {copiedDemoLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                        <span>{copiedDemoLink ? 'Copied!' : 'Copy Client Demo Link'}</span>
                      </button>

                      <a
                        href={buildWhatsAppUrl(
                          launchedSalon.whatsapp_number,
                          `Hi! Here is your custom live salon booking & AI Autopilot demo for *${launchedSalon.name}* (${launchedSalon.city}):\n\n🔗 ${getFullDemoUrl(launchedSalon)}\n\nOpen it directly on your phone to test the 4-step booking, Chair Mirror QR & 5-Visit Loyalty!\n\n— *Bravik Labs Support Team* (braviklabs@gmail.com)`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-white" />
                        <span>Send Demo on WhatsApp</span>
                      </a>
                    </div>
                  </motion.div>
                )}
              </form>
            </div>
          </section>
        )}

        {/* SHAREABLE LINKS & PITCH VAULT */}
        {activeTab === 'pitch' && (
          <section className="bg-white rounded-2xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-indigo-600" />
                  <span>Shareable Links &amp; Pitch Vault</span>
                </h3>
                <p className="text-xs text-slate-600">
                  1-click Copy or Share on WhatsApp with your Hyderabad &amp; Vizag sales team and prospects
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold self-start">
                100% Public HTTPS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  id: 'master-public',
                  title: '1. Master Public Demo Website',
                  subtitle: 'Aura Unisex Salon & Spa (Default Demo)',
                  url: `${liveOrigin}/`,
                  pin: null,
                },
                {
                  id: 'hyderabad-luxe',
                  title: '2. Hyderabad Luxury Salon Preset Demo',
                  subtitle: 'Jubilee Hills / Madhapur TS Menu',
                  url: `${liveOrigin}/?salon=hyderabad-luxe&city=Hyderabad`,
                  pin: null,
                },
                {
                  id: 'vizag-studio',
                  title: '3. Visakhapatnam (Vizag) Salon Preset Demo',
                  subtitle: 'MVP Colony / Siripuram AP Menu',
                  url: `${liveOrigin}/?salon=vizag-studio&city=Visakhapatnam`,
                  pin: null,
                },
                {
                  id: 'chair-mirror',
                  title: '4. In-Chair Mirror QR Experience Demo',
                  subtitle: 'Live Chair #1 Timer, Add-Ons & Review',
                  url: `${liveOrigin}/?salon=demo&chair=1`,
                  pin: null,
                },
                {
                  id: 'walkin-queue',
                  title: '5. Reception Walk-In Queue Demo',
                  subtitle: 'Live Chair Wait Times & Self Check-In',
                  url: `${liveOrigin}/?salon=demo&mode=walkin`,
                  pin: null,
                },
                {
                  id: 'owner-admin',
                  title: '6. Salon Owner Autopilot Dashboard',
                  subtitle: 'Live Floor, Retention, QR Kit, Team & Stock',
                  url: `${liveOrigin}/admin`,
                  pin: 'PIN: 1234',
                },
                {
                  id: 'super-admin',
                  title: '7. Master Super-Admin Control Panel',
                  subtitle: 'Pitch Mode, Feature Switches & SEO Control',
                  url: `${liveOrigin}/super-admin`,
                  pin: 'PIN: 9999',
                },
              ].map((item) => {
                const isCopied = copiedVaultId === item.id;
                const waText = `✨ *${item.title}*\n${item.subtitle}${item.pin ? ` (${item.pin})` : ''}\n\n🔗 ${item.url}`;

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900">{item.title}</h4>
                        {item.pin && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold flex-shrink-0">
                            {item.pin}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{item.subtitle}</p>
                      <p className="text-[11px] font-mono text-indigo-700 mt-1.5 break-all bg-white px-2 py-1 rounded border border-slate-200">
                        {item.url}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(item.url);
                            setCopiedVaultId(item.id);
                            setTimeout(() => setCopiedVaultId(null), 2000);
                          } catch {
                            // ignore
                          }
                        }}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                        <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
                      </button>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-white" />
                        <span>Share on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. CLIENT SALON MANAGER & FEATURE SWITCHES */}
        {activeTab === 'salons' && (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-indigo-600" />
                <span>Parent Brands &amp; Multi-Branch Tree ({brandGroups.length} Brands • {salons.length} Branches)</span>
              </h2>
              <p className="text-xs text-slate-600">
                Unified subscription, tier branch limits &amp; expandable Branch 1, 2, 3+ controls per Parent Brand
              </p>
            </div>

            {/* Multi-Currency SaaS Revenue & Renewal Radar */}
            {(() => {
              const totalsByCurr: Record<string, { symbol: string; amount: number; count: number }> = {
                INR: { symbol: '₹', amount: 0, count: 0 },
                AED: { symbol: 'AED ', amount: 0, count: 0 },
                GBP: { symbol: '£', amount: 0, count: 0 },
                USD: { symbol: '$', amount: 0, count: 0 },
              };
              let expiringSoonCount = 0;
              brandGroups.forEach(({ primary }) => {
                const code = primary.currency_code || 'INR';
                if (!totalsByCurr[code]) {
                  totalsByCurr[code] = { symbol: primary.currency_symbol || `${code} `, amount: 0, count: 0 };
                }
                const amt = primary.plan_amount ?? PLAN_CATALOG[migratePlanTier(primary.plan_tier)].prices[primary.plan_billing || 'Quarterly'];
                totalsByCurr[code].amount += amt;
                totalsByCurr[code].count += 1;
                const st = getSubscriptionStatus(primary);
                if (st.status === 'expiring_soon' || st.status === 'grace_buffer' || st.status === 'expired') {
                  expiringSoonCount += 1;
                }
              });

              return (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {(['INR', 'AED', 'GBP', 'USD'] as const).map((code) => (
                    <div key={code} className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {code} SaaS ARR/Cycle
                      </div>
                      <div className="text-lg font-black text-slate-900 mt-0.5">
                        {totalsByCurr[code].symbol}
                        {totalsByCurr[code].amount.toLocaleString('en-US')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {totalsByCurr[code].count} {totalsByCurr[code].count === 1 ? 'Brand' : 'Brands'}
                      </div>
                    </div>
                  ))}
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 shadow-2xs col-span-2 sm:col-span-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Renewal Radar
                    </div>
                    <div className="text-lg font-black text-amber-900 mt-0.5">
                      {expiringSoonCount} Due
                    </div>
                    <div className="text-[11px] text-amber-700">
                      3-Day Grace Active
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-4">
              {brandGroups.map(({ brandId, primary: s, branches }) => {
                const sub = getSubscriptionStatus(s);
                const subPillCls =
                  sub.status === 'active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : sub.status === 'expiring_soon'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : sub.status === 'grace_buffer'
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200';

                const billingCycle: PlanBilling = s.plan_billing || 'Quarterly';
                const currentTier = migratePlanTier(s.plan_tier);
                const tierMeta = PLAN_CATALOG[currentTier];
                const isExpanded = expandedBrands[brandId] !== false;
                const renewBtnLabel =
                  billingCycle === 'Monthly'
                    ? 'Renew (+1 Mo)'
                    : billingCycle === 'Yearly'
                    ? 'Renew (+1 Yr)'
                    : 'Renew (+3 Mos)';
                const planAmount = s.plan_amount ?? tierMeta.prices[billingCycle];
                const renewalAlertMsg = [
                  `Hello *${s.name}* Team 👋`,
                  `This is a polite subscription reminder from *Bravik Labs • Salon Autopilot*.`,
                  `📌 *Plan:* ${currentTier} (${billingCycle} • ${formatINR(planAmount)})`,
                  `⏳ *Status:* ${sub.label} (Expiry: ${sub.expiresAt})`,
                  `Please complete your recharge of *${formatINR(planAmount)}* for the next ${billingCycle.toLowerCase()} cycle to keep your online bookings & AI Autopilot running uninterrupted!`,
                  ``,
                  `— *Bravik Labs Support Team* (braviklabs@gmail.com)`,
                ].join('\n');

                return (
                <div
                  key={brandId}
                  className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4"
                >
                  {/* Parent Brand Master Header */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <SalonMonogram
                        salon={s}
                        sizeClass="w-11 h-11"
                        logoHeightClass="h-11 w-auto max-w-[140px]"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-base text-slate-900">{s.name}</h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold flex items-center gap-1">
                            <GitBranch className="w-3 h-3" />
                            {branches.length} {branches.length === 1 ? 'Branch' : 'Branches'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold flex items-center gap-1">
                            <Globe className="w-3 h-3 text-slate-400" />
                            {s.custom_domain || s.domain || `${s.slug}.salonos.in`}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            s.custom_domain ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}>
                            SSL: {s.custom_domain ? 'Active' : s.ssl_status || 'Custom'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-3">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Expires: {sub.expiresAt}
                          </span>
                          <span>WhatsApp: +{s.whatsapp_number}</span>
                          <span>Master PIN: <strong className="font-mono text-slate-700">{s.owner_master_pin || '9999'}</strong></span>
                        </p>
                      </div>
                    </div>

                    {/* Dedicated Subscription & Price Column/Badge */}
                    <div className="flex flex-col items-start lg:items-end gap-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${TIER_STYLES[currentTier]}`}
                      >
                        {tierMeta.badgeLabel}
                      </span>
                      <div className="text-sm font-black text-slate-900">
                        {formatINR(planAmount)}{' '}
                        <span className="text-xs font-semibold text-slate-500">/ {billingCycle}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${subPillCls}`}>
                        {sub.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const cloneName = `${s.name} Copy`;
                          await cloneSalonBlueprint(s.id, cloneName, s.city);
                          await loadSalons();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                        <span>Clone Blueprint</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await renewSalonSubscription(s.id, billingCycle);
                          await loadSalons();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                      >
                        {renewBtnLabel}
                      </button>

                      <a
                        href={buildWhatsAppUrl(s.whatsapp_number, renewalAlertMsg, s.calling_code || '91')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send Renewal Alert</span>
                      </a>

                      <select
                        value={currentTier}
                        onChange={(e) =>
                          handlePlanChange(brandId, e.target.value as PlanTier, billingCycle)
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {PLAN_TIERS.map((pt) => (
                          <option key={pt} value={pt}>
                            {PLAN_CATALOG[pt].badgeLabel}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleOpenAddBranch(s, branches.length)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Branch</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBrands((prev) => ({ ...prev, [brandId]: !isExpanded }))
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold flex items-center gap-1"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{isExpanded ? 'Hide Branches' : `Show Branches (${branches.length})`}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'brand',
                            brandId,
                            name: s.name,
                            branchCount: branches.length,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1"
                        title="Permanently Delete Client & All Branches"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Client</span>
                      </button>
                    </div>
                  </div>

                  {/* Unified Brand Subscription Controls Strip */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-bold text-slate-700">Billing Cycle:</span>
                    <select
                      value={billingCycle}
                      onChange={async (e) => {
                        const nextBilling = e.target.value as PlanBilling;
                        await updateBrandSubscription(brandId, {
                          plan_billing: nextBilling,
                          plan_amount: PLAN_CATALOG[currentTier].prices[nextBilling],
                        });
                        await loadSalons();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800"
                    >
                      {(['Monthly', 'Quarterly', 'Yearly'] as PlanBilling[]).map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>

                    <span className="font-bold text-slate-700">Amount (₹):</span>
                    <input
                      type="number"
                      value={planAmount}
                      onChange={async (e) => {
                        await updateBrandSubscription(brandId, { plan_amount: Number(e.target.value) || 0 });
                        await loadSalons();
                      }}
                      className="w-24 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800"
                    />

                    <span className="font-bold text-slate-700">Expiry Date:</span>
                    <input
                      type="date"
                      value={sub.expiresAt}
                      onChange={async (e) => {
                        await updateBrandSubscription(brandId, {
                          subscription_expires_at: e.target.value,
                          renewal_date: e.target.value,
                        });
                        await loadSalons();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800"
                    />

                    <span className="font-bold text-slate-700">Region:</span>
                    <select
                      value={s.country_code || 'IN'}
                      onChange={async (e) => {
                        const cp = GLOBAL_COUNTRY_PRESETS[e.target.value as CountryPresetKey];
                        await updateBrandSubscription(brandId, {
                          country_code: cp.country_code,
                          currency_code: cp.currency_code,
                          currency_symbol: cp.currency_symbol,
                          calling_code: cp.calling_code,
                          timezone: cp.timezone,
                          tax_label: cp.tax_label,
                          min_loyalty_bill_inr: cp.min_loyalty_spend,
                        });
                        await loadSalons();
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800"
                    >
                      {Object.values(GLOBAL_COUNTRY_PRESETS).map((cp) => (
                        <option key={cp.country_code} value={cp.country_code}>
                          {cp.label}
                        </option>
                      ))}
                    </select>

                    <span className="font-bold text-slate-700">Normal / VIP Chairs:</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={s.normal_chairs_count ?? s.total_chairs ?? 5}
                      onChange={async (e) => {
                        const nc = Number(e.target.value) || 5;
                        const vc = s.vip_chairs_count ?? 0;
                        await updateSalonConfig(s.id, { normal_chairs_count: nc, total_chairs: nc + vc });
                        await loadSalons();
                      }}
                      title="Normal Styling Chairs"
                      className="w-14 px-2 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800 text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={s.vip_chairs_count ?? 0}
                      onChange={async (e) => {
                        const vc = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                        const nc = s.normal_chairs_count ?? s.total_chairs ?? 5;
                        await updateSalonConfig(s.id, { vip_chairs_count: vc, total_chairs: nc + vc });
                        await loadSalons();
                      }}
                      title="VIP Chairs / Suites"
                      className="w-14 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 font-semibold text-amber-900 text-center"
                    />

                    <span className="font-bold text-slate-700 ml-auto">Owner Mobile:</span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={s.owner_phone || ''}
                      onChange={async (e) => {
                        await updateBrandSubscription(brandId, { owner_phone: e.target.value.replace(/\D/g, '') });
                        await loadSalons();
                      }}
                      className="w-28 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800"
                    />

                    <span className="font-bold text-slate-700">Owner Master PIN:</span>
                    <input
                      type="tel"
                      maxLength={4}
                      value={s.owner_master_pin || '9999'}
                      onChange={async (e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        await updateBrandSubscription(brandId, { owner_master_pin: digits || '9999' });
                        await loadSalons();
                      }}
                      className="w-16 px-2 py-1 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-900 text-center"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const clientUrl = s.custom_domain
                          ? `https://${s.custom_domain.replace(/^https?:\/\//i, '')}`
                          : `${liveOrigin}/?salon=${s.slug}`;
                        navigator.clipboard?.writeText(clientUrl);
                        setCopiedVaultId(`client-${s.id}`);
                        setTimeout(() => setCopiedVaultId(null), 2200);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold flex items-center gap-1"
                    >
                      {copiedVaultId === `client-${s.id}` ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedVaultId === `client-${s.id}` ? 'Copied Client Link ✓' : 'Copy Client Link'}</span>
                    </button>

                    {(() => {
                      const globeIcon = String.fromCodePoint(0x1F310);
                      const crownIcon = String.fromCodePoint(0x1F451);
                      const lockIcon = String.fromCodePoint(0x1F510);
                      const checkIcon = String.fromCodePoint(0x2705);
                      const logoParam =
                        s.logo_url && s.logo_url.length < 2000
                          ? `&logo=${encodeURIComponent(s.logo_url)}`
                          : '';
                      const shareAccessMsg = [
                        `*BRAVIK LABS — SALON AUTOPILOT*`,
                        `Official System Access for *${s.name}*`,
                        ``,
                        `${globeIcon} *Customer Booking Website:*`,
                        `${liveOrigin}/?salon=${s.slug}&name=${encodeURIComponent(s.name)}&city=${encodeURIComponent(s.city)}${logoParam}`,
                        ``,
                        `${crownIcon} *Owner Admin Command Portal:*`,
                        `${liveOrigin}/admin?salon=${s.slug}&name=${encodeURIComponent(s.name)}&city=${encodeURIComponent(s.city)}${logoParam}`,
                        ``,
                        `${lockIcon} *Security Credentials:*`,
                        `• Owner Master PIN: *${s.owner_master_pin || '9999'}*`,
                        ...(branches.length > 1
                          ? branches.map(
                              (b, idx) =>
                                `• Branch ${b.branch_number || idx + 1} (${b.city}) PIN: *${b.branch_pin || b.owner_pin || '1234'}*`
                            )
                          : [`• Branch 1 PIN: *${s.branch_pin || s.owner_pin || '1234'}*`]),
                        ``,
                        `${checkIcon} _Install on iPhone or Android: Open your Owner Portal link and tap "Add to Home Screen" for full-screen mobile app access._`,
                        ``,
                        `— *Bravik Labs Support Team* (braviklabs@gmail.com)`,
                      ].join('\n');

                      return (
                        <a
                          href={buildWhatsAppUrl(
                            s.owner_phone || s.whatsapp_number,
                            shareAccessMsg,
                            s.calling_code || '91'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1"
                        >
                          <MessageCircle className="w-3 h-3 fill-white" />
                          <span>Share Access</span>
                        </a>
                      );
                    })()}
                  </div>

                  {/* Expandable Branch 1, 2, 3+ Tree */}
                  {isExpanded && (
                    <div className="pl-3 sm:pl-5 border-l-2 border-indigo-200 space-y-2.5">
                      {branches.map((branch, bIdx) => (
                        <div
                          key={branch.id}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold">
                                Branch {branch.branch_number || bIdx + 1}
                              </span>
                              <span className="font-bold text-xs text-slate-900">
                                {branch.branch_label || `${branch.name} • ${branch.city}`}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {branch.city} • {branch.total_chairs} Chairs
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate max-w-xl">
                              {branch.address}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-white px-2 py-1 rounded-lg border border-slate-200">
                              <span>Branch PIN:</span>
                              <input
                                type="tel"
                                maxLength={4}
                                value={branch.branch_pin || branch.owner_pin || '1234'}
                                onChange={async (e) => {
                                  const pin = e.target.value.replace(/\D/g, '').slice(0, 4);
                                  await updateSalonConfig(branch.id, {
                                    branch_pin: pin,
                                    owner_pin: pin,
                                  });
                                  await loadSalons();
                                }}
                                className="w-12 font-mono font-bold text-slate-900 text-center focus:outline-none"
                              />
                            </label>

                            <Link
                              href={`/${buildCrossDeviceQuery(branch)}`}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <span>Public Site</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>

                            <a
                              href={`/admin${buildCrossDeviceQuery(branch)}&sa_access=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <span>Open Admin</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>

                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(`${liveOrigin}/admin${buildCrossDeviceQuery(branch)}`);
                                  setCopiedVaultId(`owner-${branch.id}`);
                                  setTimeout(() => setCopiedVaultId(null), 2000);
                                } catch {
                                  // ignore
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedVaultId === `owner-${branch.id}` ? 'Copied!' : 'Manager Link'}</span>
                            </button>

                            {customizingSalonId === branch.id && (
                              <button
                                type="button"
                                onClick={() => handleSaveAndSyncCustomizer(branch)}
                                disabled={isSyncingBranch}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-bold shadow-sm flex items-center gap-1.5 transition-all"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isSyncingBranch ? 'Saving...' : 'Save & Sync Changes'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                if (customizingSalonId === branch.id) {
                                  setCustomizingSalonId(null);
                                } else {
                                  setCustomizingSalonId(branch.id);
                                  loadCustomizationForSalon(branch.id);
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                customizingSalonId === branch.id
                                  ? 'bg-slate-800 text-white border-slate-900 hover:bg-slate-700'
                                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
                              }`}
                            >
                              {customizingSalonId === branch.id ? 'Close Customizer' : 'Customize Menu & Stock'}
                            </button>

                            {branches.length >= 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'branch',
                                    branchId: branch.id,
                                    name: branch.branch_label || branch.name,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete Branch</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 6 Instant Feature Switches (Shared across Brand) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 pt-3 border-t border-slate-100">
                    {[
                      { key: 'enable_chairs' as const, label: 'Chair Floor Radar' },
                      { key: 'enable_staff_tiers' as const, label: 'Staff Expertise Tiers' },
                      { key: 'enable_inventory' as const, label: 'Auto-Deduct Stock' },
                      { key: 'enable_loyalty' as const, label: '5-Visit Loyalty' },
                      { key: 'enable_instagram' as const, label: 'Instagram & SEO' },
                      { key: 'enable_ai_advisor' as const, label: 'AI Style Advisor' },
                    ].map((item) => {
                      const enabled = s.feature_flags[item.key] !== false;
                      return (
                        <button
                          key={item.key}
                          onClick={() => handleToggleFlag(s.id, item.key, !enabled)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                            enabled
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <span className="text-[11px] leading-tight pr-2">{item.label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              enabled
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-300 text-slate-700'
                            }`}
                          >
                            {enabled ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-Branch Logo, Service & Product Customizer */}
                  {branches.some((b) => b.id === customizingSalonId) && (() => {
                    const targetBranch = branches.find((b) => b.id === customizingSalonId)!;
                    return (
                      <div className="pt-4 border-t border-slate-200 space-y-5">
                        {/* Customizer Top Header Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-100/90 border border-slate-200">
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                              <span>Customizing {targetBranch.branch_label || targetBranch.name}</span>
                              <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold">
                                {targetBranch.city}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Directly update Brand Logo, Chairs, Live Menu, and Stock for this branch.
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {branchSyncMsg && (
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 border shadow-sm ${
                                  branchSyncMsg.includes('✓') || branchSyncMsg.includes('Saved')
                                    ? 'text-emerald-800 bg-emerald-50 border-emerald-300'
                                    : branchSyncMsg.includes('Saving')
                                    ? 'text-amber-800 bg-amber-50 border-amber-300'
                                    : 'text-rose-800 bg-rose-50 border-rose-300'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    branchSyncMsg.includes('✓') || branchSyncMsg.includes('Saved')
                                      ? 'bg-emerald-500'
                                      : branchSyncMsg.includes('Saving')
                                      ? 'bg-amber-500 animate-pulse'
                                      : 'bg-rose-500'
                                  }`}
                                />
                                {branchSyncMsg}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSaveAndSyncCustomizer(targetBranch)}
                              disabled={isSyncingBranch}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isSyncingBranch ? 'Saving to Cloud...' : 'Save & Sync Changes'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomizingSalonId(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors"
                            >
                              Close
                            </button>
                          </div>
                        </div>

                        {/* 1. Salon Brand Logo */}
                        <LogoUploader
                          logoUrl={targetBranch.logo_url}
                          salonName={targetBranch.name}
                          primaryColor={targetBranch.primary_color}
                          blendWhite={targetBranch.logo_blend_white !== false}
                          onToggleBlendWhite={async (val) => {
                            await updateSalonConfig(targetBranch.id, { logo_blend_white: val });
                            const st = getCloudSyncStatus();
                            setBranchSyncMsg(st.message);
                            setTimeout(() => setBranchSyncMsg(''), 4000);
                            await loadSalons();
                          }}
                          onChange={async (newLogo, meta) => {
                            await updateSalonConfig(targetBranch.id, {
                              logo_url: newLogo,
                              ...(meta
                                ? {
                                    logo_is_dark_ink: Boolean(meta.isDarkInk),
                                    pwa_icon_url: meta.pwaIconUrl,
                                  }
                                : {}),
                            });
                            const st = getCloudSyncStatus();
                            setBranchSyncMsg(st.message);
                            setTimeout(() => setBranchSyncMsg(''), 4000);
                            await loadSalons();
                          }}
                        />

                        {/* 1A. Storefront Mode (2D / 3D Spatial), Member Discount, GST & Hours */}
                        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <Box className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Storefront Mode, Discounts, Tax &amp; Real Hours</span>
                            </div>
                            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateSalonConfig(targetBranch.id, { storefront_mode: 'editorial_2d' });
                                  await loadSalons();
                                }}
                                className={`px-2.5 py-1 rounded-md ${
                                  (targetBranch.storefront_mode || 'editorial_2d') === 'editorial_2d'
                                    ? 'bg-slate-900 text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                2D Editorial
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateSalonConfig(targetBranch.id, { storefront_mode: 'spatial_3d' });
                                  await loadSalons();
                                }}
                                className={`px-2.5 py-1 rounded-md ${
                                  targetBranch.storefront_mode === 'spatial_3d'
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                3D Spatial
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Member Discount (%)</label>
                              <input
                                type="number"
                                min={0}
                                max={80}
                                value={targetBranch.member_discount_percent ?? 0}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, {
                                    member_discount_percent: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                                  });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">GST / Tax (%)</label>
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={targetBranch.gst_percent ?? 0}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, {
                                    gst_percent: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                                  });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Opens</label>
                              <input
                                type="time"
                                value={targetBranch.opening_time || '09:30'}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, { opening_time: e.target.value });
                                  await loadSalons();
                                }}
                                className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Closes</label>
                              <input
                                type="time"
                                value={targetBranch.closing_time || '21:00'}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, { closing_time: e.target.value });
                                  await loadSalons();
                                }}
                                className="w-full px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Weekly Off</label>
                              <input
                                type="text"
                                placeholder="None"
                                value={targetBranch.weekly_off_day || ''}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, { weekly_off_day: e.target.value });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
                              />
                            </div>
                          </div>
                        </div>

                        {/* 1B. Branch Manager WhatsApp, Email, Address & Google Maps Pin */}
                        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                              Branch Manager WhatsApp (Customer Bookings)
                            </label>
                            <input
                              type="tel"
                              value={targetBranch.branch_manager_whatsapp || targetBranch.whatsapp_number || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, {
                                  branch_manager_whatsapp: e.target.value,
                                  whatsapp_number: e.target.value,
                                });
                                await loadSalons();
                              }}
                              placeholder="e.g. 9198XXXXXXXX"
                              className="w-full px-3 py-2 rounded-xl bg-emerald-50/40 border border-emerald-200 text-xs font-semibold text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Google Maps Location Pin URL
                            </label>
                            <input
                              type="url"
                              value={targetBranch.google_maps_url || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { google_maps_url: e.target.value });
                                await loadSalons();
                              }}
                              placeholder="https://maps.google.com/?q=..."
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Branch Street Address
                            </label>
                            <input
                              type="text"
                              value={targetBranch.address || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { address: e.target.value });
                                await loadSalons();
                              }}
                              placeholder="Exact street address"
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Branch Email (Optional)
                            </label>
                            <input
                              type="email"
                              value={targetBranch.branch_email || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { branch_email: e.target.value });
                                await loadSalons();
                              }}
                              placeholder="e.g. hello@salon.in"
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                            />
                          </div>
                        </div>

                        {/* 1B-2. Automated WhatsApp Business Retention */}
                        <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-indigo-950">
                              WhatsApp Business Automation Connection
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateSalonConfig(targetBranch.id, {
                                  retention_auto_enabled: !targetBranch.retention_auto_enabled,
                                });
                                await loadSalons();
                              }}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                                targetBranch.retention_auto_enabled
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-300'
                              }`}
                            >
                              Automated WhatsApp Retention: {targetBranch.retention_auto_enabled ? 'ON' : 'OFF'}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="tel"
                              placeholder="WhatsApp Business Number"
                              value={targetBranch.whatsapp_business_number || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { whatsapp_business_number: e.target.value });
                                await loadSalons();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                            />
                            <input
                              type="text"
                              placeholder="Meta Phone Number ID"
                              value={targetBranch.whatsapp_phone_number_id || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { whatsapp_phone_number_id: e.target.value });
                                await loadSalons();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-900"
                            />
                            <input
                              type="url"
                              placeholder="n8n Retention Webhook URL"
                              value={targetBranch.n8n_retention_webhook_url || ''}
                              onChange={async (e) => {
                                await updateSalonConfig(targetBranch.id, { n8n_retention_webhook_url: e.target.value });
                                await loadSalons();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                            />
                          </div>
                        </div>

                        {/* 1C. Custom Client Chair Designs */}
                        <ChairPhotoUploader
                          normalChairUrl={targetBranch.normal_chair_image_url}
                          vipChairUrl={targetBranch.vip_chair_image_url}
                          vipLabel={targetBranch.vip_chair_label || 'VIP Chair'}
                          onChangeNormal={async (url) => {
                            await updateSalonConfig(targetBranch.id, { normal_chair_image_url: url });
                            await loadSalons();
                          }}
                          onChangeVip={async (url) => {
                            await updateSalonConfig(targetBranch.id, { vip_chair_image_url: url });
                            await loadSalons();
                          }}
                        />

                        {/* 1D. Real Before & After Lookbook Photo Manager */}
                        <LookbookManager
                          salon={targetBranch}
                          services={customServices}
                          onSaveLookbook={async (lookbook, hideStock) => {
                            await updateSalonConfig(targetBranch.id, {
                              lookbook_json: lookbook,
                              hide_stock_lookbook: hideStock,
                            });
                            await loadSalons();
                          }}
                        />

                        {/* 2. Branch Chair Configuration (Normal + VIP Chairs) */}
                        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                              <span>Branch Chairs &amp; Floor Setup</span>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                              Total: {(targetBranch.normal_chairs_count ?? 5) + (targetBranch.vip_chairs_count ?? 0)} Chairs
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Normal Styling Chairs
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={targetBranch.normal_chairs_count ?? targetBranch.total_chairs ?? 5}
                                onChange={async (e) => {
                                  const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                  const vc = targetBranch.vip_chairs_count ?? 0;
                                  await updateSalonConfig(targetBranch.id, {
                                    normal_chairs_count: val,
                                    total_chairs: val + vc,
                                  });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-amber-800 mb-1">
                                VIP Chairs / Suites
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={10}
                                value={targetBranch.vip_chairs_count ?? 0}
                                onChange={async (e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  const nc = targetBranch.normal_chairs_count ?? 5;
                                  await updateSalonConfig(targetBranch.id, {
                                    vip_chairs_count: val,
                                    total_chairs: nc + val,
                                  });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                VIP Chair Label
                              </label>
                              <input
                                type="text"
                                value={targetBranch.vip_chair_label || 'VIP Chair'}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, { vip_chair_label: e.target.value });
                                  await loadSalons();
                                }}
                                placeholder="VIP Chair"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                VIP Surcharge (₹)
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={50}
                                value={targetBranch.vip_chair_surcharge ?? 200}
                                onChange={async (e) => {
                                  await updateSalonConfig(targetBranch.id, {
                                    vip_chair_surcharge: parseInt(e.target.value, 10) || 0,
                                  });
                                  await loadSalons();
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                              />
                            </div>
                          </div>
                        </div>

                        {/* 3. Service Menu Manager */}
                        <ServiceManagerPanel
                          salon={targetBranch}
                          services={customServices}
                          inventory={customInventory}
                          onRefresh={() => loadCustomizationForSalon(targetBranch.id)}
                        />

                        {/* 4. Inventory / Retail Stock Manager */}
                        <StockTab
                          salon={targetBranch}
                          inventory={customInventory}
                          onRefresh={() => loadCustomizationForSalon(targetBranch.id)}
                        />

                        {/* 4B. Bulk Importer & Niche Starter Packs */}
                        <BulkImporterPanel
                          onApplyImport={async (srv, stk, replaceExisting, starterPaletteId, rules) => {
                            await bulkImportMenuAndStock(targetBranch.id, srv, stk, replaceExisting);
                            const ruleUpdates: Partial<Salon> = {};
                            if (rules?.memberDiscountPercent !== undefined) {
                              ruleUpdates.member_discount_percent = rules.memberDiscountPercent;
                            }
                            if (rules?.gstPercent !== undefined) {
                              ruleUpdates.gst_percent = rules.gstPercent;
                            }
                            if (rules?.detectedCurrency) {
                              ruleUpdates.currency_code = rules.detectedCurrency.currency_code;
                              ruleUpdates.currency_symbol = rules.detectedCurrency.currency_symbol;
                              ruleUpdates.tax_label = rules.detectedCurrency.tax_label;
                              if (rules.detectedCurrency.country_code) {
                                ruleUpdates.country_code = rules.detectedCurrency.country_code;
                              }
                              if (rules.detectedCurrency.gst_percent !== undefined) {
                                ruleUpdates.gst_percent = rules.detectedCurrency.gst_percent;
                              }
                            }
                            if (starterPaletteId) {
                              const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === starterPaletteId);
                              if (pal) {
                                ruleUpdates.shade_palette = pal.id;
                                ruleUpdates.primary_color = pal.primary;
                                ruleUpdates.secondary_color = pal.secondary;
                              }
                            }
                            if (Object.keys(ruleUpdates).length > 0) {
                              await updateSalonConfig(targetBranch.id, ruleUpdates);
                            }
                            await loadSalons();
                            await loadCustomizationForSalon(targetBranch.id);
                          }}
                        />

                        {/* 4C. Pine Labs Online (Plural) Gateway Settings */}
                        <PineLabsConfigPanel
                          salon={targetBranch}
                          originUrl={liveOrigin}
                          onChange={async (upd) => {
                            await updateSalonConfig(targetBranch.id, upd);
                            await loadSalons();
                          }}
                        />

                        {/* 4D. Direct Counter UPI QR Setup */}
                        <UpiConfigPanel
                          upiId={targetBranch.upi_id || ''}
                          upiPayeeName={targetBranch.upi_payee_name || ''}
                          defaultPayeeName={targetBranch.name}
                          onChange={async (upd) => {
                            await updateSalonConfig(targetBranch.id, upd);
                            await loadSalons();
                          }}
                        />

                        {/* 5. Sticky Bottom Action Bar */}
                        <div className="sticky bottom-3 z-30 p-3 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-700 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-white">
                          <div className="flex items-center gap-2 text-xs">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            <div>
                              <span className="font-bold">Sync Branch Updates:</span>{' '}
                              <span className="text-slate-300">
                                Logo, {(targetBranch.normal_chairs_count ?? 5) + (targetBranch.vip_chairs_count ?? 0)} Chairs, {customServices.length} Services, {customInventory.length} Stock items
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                            {branchSyncMsg && (
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                                  branchSyncMsg.includes('✓') || branchSyncMsg.includes('Saved')
                                    ? 'text-emerald-300 bg-emerald-950/80 border border-emerald-600'
                                    : branchSyncMsg.includes('Saving')
                                    ? 'text-amber-300 bg-amber-950/80 border border-amber-600 animate-pulse'
                                    : 'text-rose-300 bg-rose-950/80 border border-rose-600'
                                }`}
                              >
                                {branchSyncMsg}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSaveAndSyncCustomizer(targetBranch)}
                              disabled={isSyncingBranch}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{isSyncingBranch ? 'Saving to Cloud...' : 'Save & Sync Changes'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. SEO & SOCIAL CONTROL PANEL */}
        {activeTab === 'seo' && (
          <section className="bg-white rounded-2xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Search className="w-5 h-5 text-indigo-600" />
                  <span>SEO &amp; Social Control Panel</span>
                </h2>
                <p className="text-xs text-slate-600">
                  Edit Meta Title, Meta Description, Google Review URL, and Instagram Reel links per salon
                </p>
              </div>

              <select
                value={selectedSeoSalonId}
                onChange={(e) => {
                  const found = salons.find((s) => s.id === e.target.value);
                  if (found) selectSalonForSeo(found);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {salons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SEO Meta Title
                  </label>
                  <input
                    type="text"
                    value={seoForm.meta_title}
                    onChange={(e) => setSeoForm({ ...seoForm, meta_title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SEO Meta Description
                  </label>
                  <textarea
                    rows={3}
                    value={seoForm.meta_description}
                    onChange={(e) => setSeoForm({ ...seoForm, meta_description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    1-Tap Google Review URL
                  </label>
                  <input
                    type="url"
                    value={seoForm.google_review_url}
                    onChange={(e) => setSeoForm({ ...seoForm, google_review_url: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agency Attribution Text (Footer &amp; Booking Pass)
                  </label>
                  <input
                    type="text"
                    value={seoForm.agency_attribution}
                    onChange={(e) => setSeoForm({ ...seoForm, agency_attribution: e.target.value })}
                    placeholder="Autopilot System by Bravik Labs"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Instagram className="w-4 h-4 text-pink-600" />
                  <span>Instagram Reel Showcase Links</span>
                </label>
                {reelsForm.map((reel, idx) => (
                  <div key={reel.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <input
                      type="text"
                      value={reel.title}
                      onChange={(e) => {
                        const copy = [...reelsForm];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setReelsForm(copy);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <input
                      type="url"
                      value={reel.video_url}
                      onChange={(e) => {
                        const copy = [...reelsForm];
                        copy[idx] = { ...copy[idx], video_url: e.target.value };
                        setReelsForm(copy);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              {seoSaved && (
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" />
                  SEO &amp; Social Settings Saved!
                </span>
              )}
              <button
                onClick={handleSaveSeo}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Save className="w-4 h-4" />
                <span>Save SEO &amp; Social Settings</span>
              </button>
            </div>
          </section>
        )}

        {/* 4. SECURITY PROFILE, AGENCY BACKUP & AUDIT LOG */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-6">
              {/* Super-Admin Security Profile */}
              <section className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-indigo-600" />
                  <span>Super-Admin Security Profile</span>
                </h2>
                <p className="text-xs text-slate-600">
                  Registered mobile number used for 100% free 6-digit WhatsApp OTP PIN recovery.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Super-Admin Mobile (10-digit)
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={saConfig.super_admin_phone}
                      onChange={(e) =>
                        setSaConfig({ ...saConfig, super_admin_phone: e.target.value.replace(/\D/g, '') })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Super-Admin PIN (4-digit)
                    </label>
                    <input
                      type="tel"
                      maxLength={4}
                      value={saConfig.super_admin_pin}
                      onChange={(e) =>
                        setSaConfig({ ...saConfig, super_admin_pin: e.target.value.replace(/\D/g, '') })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3">
                  {saProfileSaved && (
                    <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Security Profile Saved!
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = await updateSuperAdminConfig(saConfig);
                      setSaConfig(updated);
                      setSaProfileSaved(true);
                      await loadSalons();
                      setTimeout(() => setSaProfileSaved(false), 2500);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Security Profile</span>
                  </button>
                </div>
              </section>

              {/* 1-Click Agency Backup & Restore */}
              <section className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Download className="w-5 h-5 text-indigo-600" />
                  <span>Full Agency Backup &amp; Restore (.json)</span>
                </h2>
                <p className="text-xs text-slate-600">
                  Export or restore all onboarded salons, subscriptions, service menus, inventory, and configurations in one timestamped JSON file.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export Full Backup (.json)</span>
                  </button>

                  <input
                    ref={backupFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async (ev) => {
                        const res = importFullBackupJson(String(ev.target?.result || ''));
                        if (res.ok) {
                          setImportStatus(`Restored ${res.count} salons!`);
                          await loadSalons();
                        } else {
                          setImportStatus(res.error || 'Import failed');
                        }
                        setTimeout(() => setImportStatus(''), 3500);
                      };
                      reader.readAsText(file);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => backupFileRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Import Backup (.json)</span>
                  </button>
                </div>
                {importStatus && (
                  <p className="text-xs font-semibold text-emerald-700">{importStatus}</p>
                )}
              </section>
            </div>

            {/* Super-Admin Activity Audit Log */}
            <section className="lg:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600" />
                  <span>Super-Admin Activity Audit Log</span>
                </h2>
                <span className="text-[11px] font-semibold text-slate-500">IST Timestamps</span>
              </div>

              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {saLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                      <span className="text-indigo-600">{log.type}</span>
                      <span>{formatISTDateTime(log.timestamp)}</span>
                    </div>
                    <p className="font-medium text-slate-800">{log.message}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Add Branch Modal */}
      {addBranchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Add Branch to {addBranchTarget.name}</h3>
                <p className="text-[11px] text-slate-500">Shares parent subscription &amp; 5-visit loyalty wallet</p>
              </div>
              <button type="button" onClick={() => setAddBranchTarget(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmAddBranch} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Label *</label>
                <input
                  type="text"
                  required
                  value={branchLabelInput}
                  onChange={(e) => setBranchLabelInput(e.target.value)}
                  placeholder="e.g. Branch 2 • Madhapur"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={branchCityInput}
                    onChange={(e) => setBranchCityInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Normal Chairs</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={branchNormalChairsInput}
                    onChange={(e) => setBranchNormalChairsInput(Math.max(1, Number(e.target.value) || 4))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">VIP Chairs</label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={branchVipChairsInput}
                    onChange={(e) => setBranchVipChairsInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Address</label>
                <input
                  type="text"
                  value={branchAddressInput}
                  onChange={(e) => setBranchAddressInput(e.target.value)}
                  placeholder="Street / Locality"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-emerald-800 mb-1">Branch Manager WhatsApp</label>
                  <input
                    type="tel"
                    value={branchManagerWaInput}
                    onChange={(e) => setBranchManagerWaInput(e.target.value)}
                    placeholder="e.g. 98XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl bg-emerald-50/40 border border-emerald-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Google Maps Pin URL</label>
                  <input
                    type="url"
                    value={branchMapsInput}
                    onChange={(e) => setBranchMapsInput(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Email (Optional)</label>
                <input
                  type="email"
                  value={branchEmailInput}
                  onChange={(e) => setBranchEmailInput(e.target.value)}
                  placeholder="e.g. branch@salon.in"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Opens</label>
                  <input
                    type="time"
                    value={branchOpeningInput}
                    onChange={(e) => setBranchOpeningInput(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Closes</label>
                  <input
                    type="time"
                    value={branchClosingInput}
                    onChange={(e) => setBranchClosingInput(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Manager PIN</label>
                  <input
                    type="tel"
                    maxLength={4}
                    value={branchPinInput}
                    onChange={(e) => setBranchPinInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={branchCloneMenuInput}
                  onChange={(e) => setBranchCloneMenuInput(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>1-Click Clone Parent Menu, Staff &amp; Theme</span>
              </label>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setAddBranchTarget(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                  Create Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tier Branch Limit Upgrade Guard Modal */}
      {upgradePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-amber-200 shadow-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">Branch Limit Reached</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{upgradePrompt.reason}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUpgradePrompt(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  const billing: PlanBilling = 'Yearly';
                  await handlePlanChange(upgradePrompt.brandId, upgradePrompt.nextTier, billing);
                  await updateBrandSubscription(upgradePrompt.brandId, { plan_billing: billing });
                  setUpgradePrompt(null);
                  await loadSalons();
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Upgrade to {upgradePrompt.nextTier}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Permanent Delete Client / Branch Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-rose-200 shadow-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {deleteTarget.type === 'brand'
                    ? `Delete ${deleteTarget.name} (${deleteTarget.branchCount} ${
                        deleteTarget.branchCount === 1 ? 'Branch' : 'Branches'
                      })`
                    : `Delete ${deleteTarget.name}`}
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  This will permanently delete <strong>{deleteTarget.name}</strong>, all its branches, services, staff, chair records, loyalty history, and deactivate its Public Website and Admin Portal.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    if (deleteTarget.type === 'brand') {
                      await deleteSalonBrand(deleteTarget.brandId);
                    } else {
                      await deleteSalonBranch(deleteTarget.branchId);
                    }
                    setDeleteTarget(null);
                    await loadSalons();
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Confirm Permanent Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <ErrorBoundary title="Super-Admin Recovery">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 text-slate-700 flex items-center justify-center text-xs">
            Loading Master Super-Admin...
          </div>
        }
      >
        <SuperAdminContent />
      </Suspense>
    </ErrorBoundary>
  );
}
