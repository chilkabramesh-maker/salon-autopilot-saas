'use client';

import React, { useState } from 'react';
import { Salon, Staff, Booking, StaffTier, StaffDutyStatus } from '@/types';
import {
  addStaff,
  updateStaffMember,
  markStaffLeft,
  updateStaffDuty,
  updateSalonConfig,
  settleStaffSalary,
} from '@/lib/storage';
import {
  formatINR,
  getISTDateString,
  formatISTTimeOnly,
  maskIndianPhone,
  getStaffDutyStatus,
  format24hTo12h,
  handleImageFallback,
} from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  Users,
  Star,
  Armchair,
  Briefcase,
  UserPlus,
  UserMinus,
  FileText,
  X,
  Eye,
  EyeOff,
  Calendar,
  Phone,
  IndianRupee,
  CheckCircle2,
  Pencil,
} from 'lucide-react';

interface TeamTabProps {
  salon: Salon;
  staff: Staff[];
  bookings: Booking[];
  searchQuery?: string;
  isOwnerMaster?: boolean;
  onRefresh?: () => void;
}

type TeamFilter = 'active' | 'left';
type LogRangeFilter = 'today' | 'week' | 'all';

const MONTHLY_PAYOUT_OPTIONS = ['1st', '5th', '7th', '10th', '15th', 'Last Day of Month'];
const WEEKLY_PAYOUT_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function computeNextPayoutDue(
  payCycle: 'Monthly' | 'Weekly' = 'Monthly',
  payoutDay: string = '5th'
): { dueDateLabel: string; isDueSoon: boolean } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (payCycle === 'Weekly') {
    const targetIdx = Math.max(0, WEEKLY_PAYOUT_OPTIONS.findIndex((d) => d.toLowerCase() === payoutDay.toLowerCase()));
    const weekdayMap = [1, 2, 3, 4, 5, 6, 0]; // Mon=1 .. Sun=0
    const desiredJsDay = weekdayMap[targetIdx];
    const diff = (desiredJsDay - today.getDay() + 7) % 7;
    const due = new Date(today.getTime() + diff * 86400000);
    return {
      dueDateLabel: `${due.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })} (Weekly)`,
      isDueSoon: diff <= 3,
    };
  }

  const year = today.getFullYear();
  const month = today.getMonth();
  const resolveDateInMonth = (y: number, m: number): Date => {
    if (payoutDay.toLowerCase().includes('last')) {
      return new Date(y, m + 1, 0);
    }
    const dayNum = parseInt(payoutDay.replace(/\D/g, ''), 10) || 5;
    const lastDay = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(dayNum, lastDay));
  };

  let due = resolveDateInMonth(year, month);
  if (due < today) {
    due = resolveDateInMonth(year, month + 1);
  }
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
  return {
    dueDateLabel: due.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
    isDueSoon: diffDays <= 3,
  };
}

const TIER_SURCHARGES: Record<StaffTier, number> = {
  'Senior Expert': 500,
  Intermediate: 200,
  'New Joiner': 0,
};

export const TeamTab: React.FC<TeamTabProps> = ({
  salon,
  staff,
  bookings,
  searchQuery = '',
  isOwnerMaster = true,
  onRefresh,
}) => {
  const [settlingStaffId, setSettlingStaffId] = useState<string | null>(null);
  const [salaryMethod, setSalaryMethod] = useState<'Cash' | 'Bank Transfer'>('Bank Transfer');
  const [incentiveToggle, setIncentiveToggle] = useState<Record<string, boolean>>({});
  const [leaveDaysMap, setLeaveDaysMap] = useState<Record<string, number>>({});
  const [salarySettledToast, setSalarySettledToast] = useState('');
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('active');
  const [showAddModal, setShowAddModal] = useState(false);
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);
  const [selectedStaffForLogs, setSelectedStaffForLogs] = useState<Staff | null>(null);
  const [logRange, setLogRange] = useState<LogRangeFilter>('all');
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});

  // Add New Staff Form State
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Hair Stylist');
  const [newTier, setNewTier] = useState<StaffTier>('Intermediate');
  const [newChair, setNewChair] = useState<number>(1);
  const [newJoinedDate, setNewJoinedDate] = useState<string>(getISTDateString());
  const [newPhone, setNewPhone] = useState('');
  const [newSalaryAmount, setNewSalaryAmount] = useState<number>(18000);
  const [newPayCycle, setNewPayCycle] = useState<'Monthly' | 'Weekly'>('Monthly');
  const [newPayoutDay, setNewPayoutDay] = useState<string>('5th');
  const [submitting, setSubmitting] = useState(false);

  // Edit Staff Drawer State
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editTier, setEditTier] = useState<StaffTier>('Intermediate');
  const [editChair, setEditChair] = useState<number>(1);
  const [editPhone, setEditPhone] = useState('');
  const [editSalaryAmount, setEditSalaryAmount] = useState<number>(18000);
  const [editPayCycle, setEditPayCycle] = useState<'Monthly' | 'Weekly'>('Monthly');
  const [editPayoutDay, setEditPayoutDay] = useState<string>('5th');
  const [savingEdit, setSavingEdit] = useState(false);

  const todayStr = getISTDateString();
  const salonCutoff = salon.half_day_cutoff || '14:00';
  const cutoffLabel = format24hTo12h(salonCutoff);

  const toggleRevealPhone = (bookingId: string) => {
    setRevealedPhones((prev) => ({ ...prev, [bookingId]: !prev[bookingId] }));
  };

  const handleDutyChange = async (
    member: Staff,
    status: StaffDutyStatus,
    note?: string
  ) => {
    await updateStaffDuty(member.id, status, note, salonCutoff);
    onRefresh?.();
  };

  const handleCutoffChange = async (newCutoff: string) => {
    await updateSalonConfig(salon.id, { half_day_cutoff: newCutoff });
    onRefresh?.();
  };

  const handleMarkLeft = async (staffId: string) => {
    await markStaffLeft(staffId);
    setConfirmLeaveId(null);
    onRefresh?.();
  };

  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRole.trim()) return;
    setSubmitting(true);
    try {
      await addStaff(salon.id, {
        name: newName.trim(),
        role: newRole.trim(),
        tier: newTier,
        tier_surcharge: TIER_SURCHARGES[newTier],
        chair_number: newChair,
        joined_date: newJoinedDate || todayStr,
        phone: newPhone.replace(/\D/g, '').slice(-10) || undefined,
        salary_amount: Math.max(0, Number(newSalaryAmount) || 0),
        base_salary_monthly: Math.max(0, Number(newSalaryAmount) || 0),
        pay_cycle: newPayCycle,
        payout_day: newPayoutDay,
      });
      setNewName('');
      setNewRole('Hair Stylist');
      setNewTier('Intermediate');
      setNewChair(1);
      setNewPhone('');
      setNewSalaryAmount(18000);
      setNewPayCycle('Monthly');
      setNewPayoutDay('5th');
      setShowAddModal(false);
      setTeamFilter('active');
      onRefresh?.();
    } finally {
      setSubmitting(false);
    }
  };

  const openEditStaff = (member: Staff) => {
    setEditingStaff(member);
    setEditRole(member.role);
    setEditTier(member.tier);
    setEditChair(member.chair_number || 1);
    setEditPhone(member.phone || '');
    setEditSalaryAmount(
      member.salary_amount ??
        member.base_salary_monthly ??
        (member.tier === 'Senior Expert' ? 32000 : member.tier === 'Intermediate' ? 22000 : 15000)
    );
    const cycle = member.pay_cycle || 'Monthly';
    setEditPayCycle(cycle);
    setEditPayoutDay(member.payout_day || (cycle === 'Weekly' ? 'Saturday' : '5th'));
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingEdit(true);
    try {
      await updateStaffMember(editingStaff.id, {
        role: editRole.trim() || editingStaff.role,
        tier: editTier,
        tier_surcharge: TIER_SURCHARGES[editTier],
        chair_number: editChair,
        phone: editPhone.replace(/\D/g, '').slice(-10) || undefined,
        salary_amount: Math.max(0, Number(editSalaryAmount) || 0),
        base_salary_monthly: Math.max(0, Number(editSalaryAmount) || 0),
        pay_cycle: editPayCycle,
        payout_day: editPayoutDay,
      });
      setEditingStaff(null);
      onRefresh?.();
    } finally {
      setSavingEdit(false);
    }
  };

  const activeTeam = staff.filter((m) => m.employment_status !== 'left');
  const exTeam = staff.filter((m) => m.employment_status === 'left');

  const q = searchQuery.trim().toLowerCase();
  const baseList = teamFilter === 'active' ? activeTeam : exTeam;
  const filtered = baseList.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.tier.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
  );

  // Filter logs for the slide-over drawer
  const getStaffLogs = (member: Staff) => {
    const memberBookings = bookings
      .filter((b) => b.staff_id === member.id && b.status !== 'cancelled')
      .sort((a, b) => {
        const dateCmp = b.booking_date.localeCompare(a.booking_date);
        if (dateCmp !== 0) return dateCmp;
        return (b.completed_at || b.arrived_at || b.booking_time).localeCompare(
          a.completed_at || a.arrived_at || a.booking_time
        );
      });

    if (logRange === 'today') {
      return memberBookings.filter((b) => b.booking_date === todayStr);
    }
    if (logRange === 'week') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const weekAgoStr = getISTDateString(weekAgo);
      return memberBookings.filter((b) => b.booking_date >= weekAgoStr);
    }
    return memberBookings;
  };

  const selectedLogs = selectedStaffForLogs ? getStaffLogs(selectedStaffForLogs) : [];
  const selectedLogsRevenue = selectedLogs.reduce((sum, b) => sum + b.total_price, 0);

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>Staff Lifecycle, Duty &amp; Service Logs</span>
          </h2>
          <p className="text-xs text-slate-600">
            Manage on-duty availability, onboarding, exits &amp; drill-down service history
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Half-Day Shift Split Time Setting */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs">
            <span className="text-[11px] font-semibold text-slate-500">Half-Day Split:</span>
            <input
              type="time"
              value={salonCutoff}
              onChange={(e) => handleCutoffChange(e.target.value)}
              className="bg-transparent font-bold text-slate-900 text-xs focus:outline-none"
              title="Half-Day Shift Split Time (default 2:00 PM)"
            />
            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              {cutoffLabel}
            </span>
          </div>

          {/* Active vs Ex-Staff Filter Pills */}
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setTeamFilter('active')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                teamFilter === 'active'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active Team ({activeTeam.length})
            </button>
            <button
              type="button"
              onClick={() => setTeamFilter('left')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                teamFilter === 'left'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ex-Staff Archive ({exTeam.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            style={{ backgroundColor: salon.primary_color }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Add New Staff</span>
          </button>
        </div>
      </div>

      {/* Staff Cards Grid */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
          {teamFilter === 'active'
            ? 'No active staff members match your search.'
            : 'No ex-staff records archived yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((member, idx) => {
            const activeCount = bookings.filter(
              (b) =>
                b.staff_id === member.id &&
                (b.status === 'in_chair' || b.status === 'confirmed')
            ).length;
            const completedBookings = bookings.filter(
              (b) => b.staff_id === member.id && b.status === 'completed'
            );
            const todayCompletedCount = completedBookings.filter(
              (b) => b.booking_date === todayStr
            ).length;
            const totalRevenue = bookings
              .filter((b) => b.staff_id === member.id && b.status !== 'cancelled')
              .reduce((sum, b) => sum + b.total_price, 0);

            const tierBadge =
              member.tier === 'Senior Expert'
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : member.tier === 'Intermediate'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-slate-100 text-slate-700 border-slate-200';

            const isLeft = member.employment_status === 'left';
            const dutyStatus = getStaffDutyStatus(member);

            return (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`p-5 rounded-2xl bg-white border shadow-sm space-y-4 ${
                  isLeft ? 'border-slate-200 opacity-85' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={member.avatar_url}
                      alt={member.name}
                      onError={handleImageFallback}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h3 className="font-bold text-sm text-slate-900 truncate">{member.name}</h3>
                      <span className="flex items-center gap-0.5 text-xs font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {member.rating}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 truncate">{member.role}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${tierBadge}`}
                      >
                        {member.tier}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {member.tier_surcharge > 0
                          ? `+${formatINR(member.tier_surcharge)}`
                          : 'Standard ₹0'}
                      </span>

                      {isLeft && (
                        <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Ex-Staff
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4-Mode Segmented Duty Selector (Active Staff Only) */}
                {!isLeft && (
                  <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDutyChange(member, 'full_present')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          dutyStatus === 'full_present'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                        }`}
                      >
                        Full Day Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDutyChange(member, 'first_half_present')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          dutyStatus === 'first_half_present'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        1st Half (Till {cutoffLabel})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDutyChange(member, 'second_half_present')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          dutyStatus === 'second_half_present'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        2nd Half (From {cutoffLabel})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDutyChange(member, 'full_holiday')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          dutyStatus === 'full_holiday'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
                        }`}
                      >
                        Full Day Holiday
                      </button>
                    </div>
                    {dutyStatus === 'full_holiday' && (
                      <input
                        type="text"
                        defaultValue={member.holiday_note || ''}
                        onBlur={(e) => handleDutyChange(member, 'full_holiday', e.target.value)}
                        placeholder="Quick note (e.g. Back Monday, Personal Leave)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-400"
                      />
                    )}
                  </div>
                )}

                {/* Metadata row */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  {member.joined_date && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Joined {member.joined_date}
                    </span>
                  )}
                  {member.phone && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3" /> {member.phone}
                    </span>
                  )}
                </div>

                {/* Totals Grid */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/70">
                    <span className="text-[10px] text-emerald-700 block font-semibold">
                      Services Completed
                    </span>
                    <span className="font-bold text-emerald-900 flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {completedBookings.length} All-Time
                    </span>
                    <span className="text-[10px] text-emerald-700 block">
                      {todayCompletedCount} Today
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200/70">
                    <span className="text-[10px] text-indigo-700 block font-semibold">
                      Total Revenue
                    </span>
                    <span className="font-bold text-indigo-900 flex items-center gap-0.5 mt-0.5">
                      <IndianRupee className="w-3 h-3" />
                      {isOwnerMaster ? formatINR(totalRevenue).replace('₹', '') : '•••'}
                    </span>
                    <span className="text-[10px] text-indigo-700 block">
                      Chair #{member.chair_number || '-'} • {activeCount} Queue
                    </span>
                  </div>
                </div>

                {/* Card Actions: View Service Details + Mark as Left */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLogRange('all');
                      setSelectedStaffForLogs(member);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Service Details</span>
                  </button>

                  {!isLeft && isOwnerMaster && (
                    <button
                      type="button"
                      onClick={() => openEditStaff(member)}
                      className="py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1"
                      title="Edit Staff & Payroll"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}

                  {!isLeft && (
                    confirmLeaveId === member.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMarkLeft(member.id)}
                          className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                        >
                          Confirm Left
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLeaveId(null)}
                          className="px-2 py-2 rounded-xl bg-slate-100 text-slate-600 text-[11px] font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveId(member.id)}
                        title="Mark staff member as left / quit job"
                        className="px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Left</span>
                      </button>
                    )
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Owner-Only Manual Salary Settlement Ledger (Zero Auto-Bank Deductions) */}
      {isOwnerMaster && activeTeam.length > 0 && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-600" />
                <span>Owner-Only Manual Salary Settlement Ledger</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Salary-based pay structure (zero auto-bank deductions). Track Normal vs. VIP chairs, revenue generated &amp; settle manually.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={salaryMethod}
                onChange={(e) => setSalaryMethod(e.target.value as 'Cash' | 'Bank Transfer')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
              >
                <option value="Bank Transfer">Method: Bank Transfer</option>
                <option value="Cash">Method: Cash Drawer</option>
              </select>
            </div>
          </div>

          {salarySettledToast && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{salarySettledToast}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3">Stylist</th>
                  <th className="py-2 px-3">Services &amp; Chairs</th>
                  <th className="py-2 px-3">Revenue Gen.</th>
                  <th className="py-2 px-3">Fixed Base</th>
                  <th className="py-2 px-3">Next Payout Due</th>
                  <th className="py-2 px-3">Leaves / Half-Day</th>
                  <th className="py-2 px-3">Incentive %</th>
                  <th className="py-2 pl-3 text-right">Net Payable &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTeam.map((member) => {
                  const memberDone = bookings.filter(
                    (b) => b.staff_id === member.id && b.status === 'completed'
                  );
                  const normalChairsCount = memberDone.filter((b) => b.chair_tier !== 'vip').length;
                  const vipChairsCount = memberDone.filter((b) => b.chair_tier === 'vip').length;
                  const revGen = memberDone.reduce((sum, b) => sum + b.total_price, 0);
                  const baseSalary = member.salary_amount ?? member.base_salary_monthly ?? (member.tier === 'Senior Expert' ? 32000 : member.tier === 'Intermediate' ? 22000 : 15000);
                  const payCycle = member.pay_cycle || 'Monthly';
                  const payoutDay = member.payout_day || (payCycle === 'Weekly' ? 'Saturday' : '5th');
                  const { dueDateLabel, isDueSoon } = computeNextPayoutDue(payCycle, payoutDay);
                  const defaultLeaves = member.duty_status === 'full_holiday' ? 1 : (member.duty_status === 'first_half_present' || member.duty_status === 'second_half_present') ? 0.5 : 0;
                  const leaves = leaveDaysMap[member.id] ?? defaultLeaves;
                  const leaveDed = Math.round(leaves * (member.leave_deduction_per_day ?? 600));
                  const incOn = incentiveToggle[member.id] ?? false;
                  const incAmt = incOn ? Math.round(revGen * ((member.incentive_percent || 5) / 100)) : 0;
                  const netPay = Math.max(0, baseSalary - leaveDed + incAmt);
                  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{member.name}</div>
                        <div className="text-[10px] text-slate-500">{member.tier} • {payCycle}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700">
                        <div>{memberDone.length} Completed</div>
                        <div className="text-[10px] text-slate-500">
                          {normalChairsCount} Normal • <span className="text-amber-700 font-semibold">{vipChairsCount} VIP</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-emerald-700">
                        {formatINR(revGen)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {formatINR(baseSalary)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800 whitespace-nowrap">{dueDateLabel}</div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1">
                          <span>Every {payoutDay}</span>
                          {isDueSoon && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              Due Soon
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={30}
                          step="0.5"
                          value={leaves}
                          onChange={(e) =>
                            setLeaveDaysMap((prev) => ({ ...prev, [member.id]: Math.max(0, Number(e.target.value) || 0) }))
                          }
                          className="w-12 px-1.5 py-1 rounded border border-slate-200 bg-slate-50 text-center font-semibold"
                        />
                        <div className="text-[10px] text-rose-600">-{formatINR(leaveDed)}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <label className="inline-flex items-center gap-1 cursor-pointer text-[11px]">
                          <input
                            type="checkbox"
                            checked={incOn}
                            onChange={(e) =>
                              setIncentiveToggle((prev) => ({ ...prev, [member.id]: e.target.checked }))
                            }
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          <span>+{member.incentive_percent || 5}%</span>
                        </label>
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <div className="font-black text-slate-900 mb-1">{formatINR(netPay)}</div>
                        <button
                          type="button"
                          disabled={settlingStaffId === member.id}
                          onClick={async () => {
                            setSettlingStaffId(member.id);
                            try {
                              await settleStaffSalary(salon.id, {
                                staff_id: member.id,
                                staff_name: member.name,
                                month_label: monthLabel,
                                base_salary: baseSalary,
                                leave_deductions: leaveDed,
                                incentive_amount: incAmt,
                                net_paid: netPay,
                                revenue_generated: revGen,
                                services_count: memberDone.length,
                                payment_method: salaryMethod,
                              });
                              setSalarySettledToast(`Marked ${member.name}'s ${monthLabel} salary (${formatINR(netPay)}) settled via ${salaryMethod}!`);
                              setTimeout(() => setSalarySettledToast(''), 4000);
                              onRefresh?.();
                            } finally {
                              setSettlingStaffId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold whitespace-nowrap"
                        >
                          {settlingStaffId === member.id ? 'Settling...' : `Mark Salary Settled (${salaryMethod})`}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add New Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-base text-slate-900">Add New Staff Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStaffSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kabir Sharma"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role *
                  </label>
                  <input
                    type="text"
                    required
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="Senior Stylist"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expertise Tier *
                  </label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as StaffTier)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Senior Expert">Senior Expert (+₹500)</option>
                    <option value="Intermediate">Intermediate (+₹200)</option>
                    <option value="New Joiner">New Joiner (₹0)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Chair #
                  </label>
                  <select
                    value={newChair}
                    onChange={(e) => setNewChair(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {Array.from({ length: salon.total_chairs }, (_, i) => i + 1).map((c) => (
                      <option key={c} value={c}>
                        Chair #{c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={newJoinedDate}
                    onChange={(e) => setNewJoinedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Salary Amount ({salon.currency_symbol || '₹'}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newSalaryAmount}
                    onChange={(e) => setNewSalaryAmount(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="18000"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pay Cycle *
                  </label>
                  <select
                    value={newPayCycle}
                    onChange={(e) => {
                      const nextCycle = e.target.value as 'Monthly' | 'Weekly';
                      setNewPayCycle(nextCycle);
                      setNewPayoutDay(nextCycle === 'Weekly' ? 'Saturday' : '5th');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Salary Payout Date *
                  </label>
                  <select
                    value={newPayoutDay}
                    onChange={(e) => setNewPayoutDay(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                  >
                    {(newPayCycle === 'Weekly' ? WEEKLY_PAYOUT_OPTIONS : MONTHLY_PAYOUT_OPTIONS).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  style={{ backgroundColor: salon.primary_color }}
                >
                  {submitting ? 'Adding...' : 'Add to Team'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Edit Staff & Payroll Drawer/Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-base text-slate-900">Edit {editingStaff.name} &amp; Payroll</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditStaff} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <input
                    type="text"
                    required
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expertise Tier</label>
                  <select
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as StaffTier)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="Senior Expert">Senior Expert</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="New Joiner">New Joiner</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Salary Amount ({salon.currency_symbol || '₹'}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editSalaryAmount}
                    onChange={(e) => setEditSalaryAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pay Cycle *</label>
                  <select
                    value={editPayCycle}
                    onChange={(e) => {
                      const nextCycle = e.target.value as 'Monthly' | 'Weekly';
                      setEditPayCycle(nextCycle);
                      setEditPayoutDay(nextCycle === 'Weekly' ? 'Saturday' : '5th');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payout Date *</label>
                  <select
                    value={editPayoutDay}
                    onChange={(e) => setEditPayoutDay(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                  >
                    {(editPayCycle === 'Weekly' ? WEEKLY_PAYOUT_OPTIONS : MONTHLY_PAYOUT_OPTIONS).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Chair #</label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, salon.total_chairs)}
                    value={editChair}
                    onChange={(e) => setEditChair(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Payroll & Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-Over Drill-Down Service Logs Modal/Drawer */}
      {selectedStaffForLogs && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            className="w-full max-w-3xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-slate-900">
                    {selectedStaffForLogs.name} — Service Logs
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                    {selectedStaffForLogs.tier}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedStaffForLogs.role} • Chair #{selectedStaffForLogs.chair_number || '-'} •{' '}
                  <span className="font-semibold text-slate-700">
                    {selectedLogs.length} Services ({formatINR(selectedLogsRevenue)})
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStaffForLogs(null)}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Range Filter Pills */}
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {(['today', 'week', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setLogRange(r)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-colors ${
                      logRange === r
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r === 'today' ? 'Today' : r === 'week' ? 'This Week' : 'All Time'}
                  </button>
                ))}
              </div>
              {salon.privacy_mask_phones && (
                <span className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full font-semibold">
                  Privacy Mode: Numbers Masked
                </span>
              )}
            </div>

            {/* Structured Table */}
            <div className="flex-1 overflow-auto p-5">
              {selectedLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No service logs found for this period.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Mobile</th>
                        <th className="py-2.5 px-3">Service(s) &amp; Bill</th>
                        <th className="py-2.5 px-3">Chair</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Arrived / Start</th>
                        <th className="py-2.5 px-3">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedLogs.map((b) => {
                        const isMasked =
                          Boolean(salon.privacy_mask_phones) && !revealedPhones[b.id];
                        const arrivedLabel =
                          formatISTTimeOnly(b.arrived_at || b.started_at) || b.booking_time;
                        const completedLabel =
                          formatISTTimeOnly(b.completed_at) ||
                          (b.status === 'completed' ? 'Completed' : b.status.replace('_', ' '));

                        return (
                          <tr key={b.id} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                              {b.customer_name}
                              {b.is_walkin && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold">
                                  Walk-In
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                              <span>{maskIndianPhone(b.customer_phone, isMasked)}</span>
                              {salon.privacy_mask_phones && (
                                <button
                                  type="button"
                                  onClick={() => toggleRevealPhone(b.id)}
                                  className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-sans font-semibold text-indigo-600 hover:text-indigo-800"
                                >
                                  {revealedPhones[b.id] ? (
                                    <EyeOff className="w-3 h-3" />
                                  ) : (
                                    <Eye className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 min-w-[180px]">
                              <div className="font-medium text-slate-900">
                                {b.service_names.join(', ')}
                              </div>
                              <div className="text-[11px] font-bold text-emerald-700">
                                {formatINR(b.total_price)} • {b.duration_minutes}m
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                              #{b.chair_number}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                              {b.booking_date}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap font-mono text-[11px]">
                              {arrivedLabel}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap font-mono text-[11px]">
                              {completedLabel}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
