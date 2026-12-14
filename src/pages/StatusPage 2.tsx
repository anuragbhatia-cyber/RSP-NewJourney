import { useState, useMemo, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router'
import { Check, CircleCheck, ArrowRight, X, Coins, FileWarning, Gavel, Inbox, Upload, FileText, Loader2, Info, Hourglass, BadgeCheck, LayoutGrid, Clock, CircleCheckBig, Search, CalendarDays, MapPin, Gift, Copy, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useModalA11y } from '@/hooks/useModalA11y'
import { usePageState } from '@/hooks/usePageState'
import { PageTransition } from '@/components/shared/PageTransition'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { SkeletonCard } from '@/components/shared/Skeleton'
import { useTranslation } from '@/hooks/useTranslation'
import { useChallanStore, type ChallanItem } from '@/stores/challanStore'

type Challan = ChallanItem & { pendingSince: string; reportedByUser?: boolean; disabled?: boolean }

interface PaidChallan {
  id: string
  challanNumber: string
  amount: number
  violation: string
  date: string
  location: string
  type: 'online' | 'court'
  paidOn: string
  paidViaChallanPay?: boolean
}

const MOCK_CHALLANS: Challan[] = [
  { id: '1', challanNumber: 'UP40838230627114376', amount: 2000, violation: 'B[2019][driver] (driving vehicle-other than two wheeler in contravention of section 3 or section 4)-drives vehicle without holding driving license.', date: '27 Jun 2023', location: 'NH-44, Gurgaon, Haryana - 122001', type: 'online', pendingSince: '24 months', premiumEligible: true },
  { id: '2', challanNumber: 'DL01234567890123456', amount: 5000, violation: 'Disobedience of any direction or obstruction of any function by a driver', date: '15 Jul 2023', location: 'Outer Ring Road, near Dhaula Kuan, New Delhi', type: 'court', pendingSince: '23 months' },
  { id: '3', challanNumber: 'HR26838230627114377', amount: 1000, violation: 'No Helmet', date: '03 Aug 2023', location: 'Sector 29 Market, Gurugram', type: 'online', pendingSince: '22 months', premiumEligible: true },
  { id: '4', challanNumber: 'DL08838230627114378', amount: 2500, violation: 'Improper Parking', date: '11 Sep 2023', location: 'Connaught Place, New Delhi', type: 'online', pendingSince: '20 months', premiumEligible: true },
  { id: '5', challanNumber: 'UP16838230627114379', amount: 10000, violation: 'Driving under the influence of alcohol exceeding permissible blood-alcohol concentration limits', date: '22 Oct 2023', location: 'Greater Noida Expressway, near Pari Chowk', type: 'court', pendingSince: '19 months' },
  { id: '6', challanNumber: 'HR26838230627114380', amount: 1500, violation: 'Without Seatbelt', date: '05 Nov 2023', location: 'NH-8, Manesar', type: 'online', pendingSince: '18 months' },
  { id: '7', challanNumber: 'DL03838230627114381', amount: 0, violation: 'Signal Jump', date: '12 Dec 2023', location: 'ITO Junction, New Delhi', type: 'online', pendingSince: '17 months', disabled: true },
  { id: '8', challanNumber: 'DL05838230627114382', amount: 3000, violation: 'Overspeeding in restricted zone', date: '18 Jan 2024', location: 'Ring Road, near AIIMS, New Delhi', type: 'court', pendingSince: '16 months', expressEligible: false },
  { id: '9', challanNumber: 'HR26838230627114383', amount: 500, violation: 'Driving without valid pollution under control certificate', date: '02 Feb 2024', location: 'Golf Course Road, Gurugram', type: 'online', pendingSince: '15 months', premiumEligible: true },
  { id: '10', challanNumber: 'DL07838230627114384', amount: 2000, violation: 'Using mobile phone while driving', date: '21 Feb 2024', location: 'Barapullah Flyover, New Delhi', type: 'online', pendingSince: '15 months', premiumEligible: true },
  { id: '11', challanNumber: 'UP14838230627114385', amount: 5000, violation: 'Driving without valid insurance', date: '09 Mar 2024', location: 'NH-9, Ghaziabad', type: 'court', pendingSince: '14 months' },
  { id: '12', challanNumber: 'DL02838230627114386', amount: 1000, violation: 'Wrong side driving', date: '27 Mar 2024', location: 'Mathura Road, near Ashram Chowk, New Delhi', type: 'online', pendingSince: '13 months', premiumEligible: true },
]

// Challans already handed to ChallanPay before this session; numbers match track-status mocks so Track Status resolves.
const MOCK_IN_PROGRESS_CHALLANS: ChallanItem[] = [
  { id: 'ip1', challanNumber: 'UP4083823062711439', amount: 1000, violation: 'Jumping red light at signalised junction', date: '14 Feb 2024', location: 'Hazratganj Chauraha, Lucknow', type: 'online' },
  { id: 'ip2', challanNumber: 'UP4083823062711440', amount: 2000, violation: 'Driving without valid pollution under control certificate', date: '02 Mar 2024', location: 'Gomti Nagar Extension, Lucknow', type: 'court' },
  { id: 'ip3', challanNumber: 'DL06838230627114390', amount: 1500, violation: 'Wrong side driving', date: '19 Apr 2024', location: 'Lajpat Nagar, New Delhi', type: 'online' },
]

const MOCK_PAID_CHALLANS: PaidChallan[] = [
  { id: 'p1', challanNumber: 'DL04838230512114300', amount: 1000, violation: 'No Parking', date: '10 Jan 2023', location: 'Karol Bagh, Delhi', type: 'online', paidOn: '15 Mar 2023', paidViaChallanPay: true },
  { id: 'p2', challanNumber: 'UP32838230418114301', amount: 2000, violation: 'Signal Jump', date: '18 Feb 2023', location: 'Lucknow-Agra Expressway', type: 'online', paidOn: '22 Apr 2023' },
  { id: 'p3', challanNumber: 'HR06838230320114302', amount: 5000, violation: 'Driving without valid insurance', date: '20 Mar 2023', location: 'Sohna Road, Gurgaon', type: 'court', paidOn: '10 May 2023', paidViaChallanPay: true },
  { id: 'p4', challanNumber: 'DL12838230225114303', amount: 1500, violation: 'Using mobile phone while driving', date: '25 Apr 2023', location: 'Dwarka, Delhi', type: 'online', paidOn: '30 Jun 2023', paidViaChallanPay: true },
  { id: 'p5', challanNumber: 'UP80838230130114304', amount: 500, violation: 'No Helmet', date: '30 May 2023', location: 'Agra, UP', type: 'online', paidOn: '15 Jul 2023' },
  { id: 'p6', challanNumber: 'HR26838230605114305', amount: 10000, violation: 'Drunk Driving', date: '05 Jun 2023', location: 'MG Road, Gurgaon', type: 'court', paidOn: '20 Aug 2023', paidViaChallanPay: true },
  { id: 'p7', challanNumber: 'DL09838230710114306', amount: 2500, violation: 'Overspeeding in school zone', date: '10 Jul 2023', location: 'Vasant Kunj, Delhi', type: 'online', paidOn: '05 Sep 2023' },
  { id: 'p8', challanNumber: 'UP16838230815114307', amount: 1000, violation: 'Without Seatbelt', date: '15 Aug 2023', location: 'Noida Expressway', type: 'online', paidOn: '01 Oct 2023', paidViaChallanPay: true },
]

type Filter = 'all' | 'online' | 'court'
type Tab = 'pending' | 'in-progress' | 'paid'

// Hoist constant arrays outside component (rerender-no-inline-components)
const FILTERS: Filter[] = ['all', 'online', 'court']

const SIDEBAR_TABS: { tab: Tab; label: string; icon: LucideIcon }[] = [
  { tab: 'pending', label: 'All', icon: LayoutGrid },
  { tab: 'in-progress', label: 'InProgress', icon: Clock },
  { tab: 'paid', label: 'Closed', icon: CircleCheckBig },
]

const FILTER_LABELS: Record<Filter, string> = { all: 'All', online: 'Online', court: 'Court' }

// Truncate a string to the first N words, appending an ellipsis if longer.
const truncateWords = (text: string, n: number) => {
  const words = text.split(/\s+/)
  return words.length > n ? words.slice(0, n).join(' ') + '…' : text
}

export function StatusPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const vehicle = searchParams.get('vehicle') || 'DL 01 AB 1234'
  const [activeTab, setActiveTab] = useState<Tab>('pending')
  const [activeFilter, setActiveFilter] = useState<Filter>('all')
  const selectedIds = useChallanStore((s) => s.selectedChallanIds)
  const toggleChallanInStore = useChallanStore((s) => s.toggleChallan)
  const selectAllInStore = useChallanStore((s) => s.selectAll)
  const setChallansInStore = useChallanStore((s) => s.setChallans)
  const submittedChallans = useChallanStore((s) => s.submittedChallans)
  const { state: pageState, retry } = usePageState()
  // Shown on every visit to the challan screen, before any results are revealed.
  const [showConsent, setShowConsent] = useState(true)
  // Keep the skeleton up behind the consent popup until the user accepts.
  const state = showConsent ? 'loading' : pageState
  const acceptConsent = () => setShowConsent(false)
  const [detailChallan, setDetailChallan] = useState<Challan | null>(null)
  const [showUnpaidWarning, setShowUnpaidWarning] = useState(false)
  const [showMissingModal, setShowMissingModal] = useState(false)
  const [showMissingInfo, setShowMissingInfo] = useState(false)
  const [showSubmittedInfo, setShowSubmittedInfo] = useState(false)
  const [tabInfo, setTabInfo] = useState<Tab | null>(null)
  const [missingFile, setMissingFile] = useState<File | null>(null)
  const [missingChallanNo, setMissingChallanNo] = useState('')
  const [missingOffence, setMissingOffence] = useState('')
  const [missingLocation, setMissingLocation] = useState('')
  const [missingSubmitting, setMissingSubmitting] = useState(false)
  const [missingDragOver, setMissingDragOver] = useState(false)
  const [reportedChallans, setReportedChallans] = useState<Challan[]>([])
  const [showChangeVehicleModal, setShowChangeVehicleModal] = useState(false)
  const [newVehicleInput, setNewVehicleInput] = useState('')
  const [newVehicleError, setNewVehicleError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const inProgressChallans = useMemo(() => {
    const ids = new Set(submittedChallans.map((c) => c.id))
    return [...submittedChallans, ...MOCK_IN_PROGRESS_CHALLANS.filter((c) => !ids.has(c.id))]
  }, [submittedChallans])
  const submittedIdSet = useMemo(() => new Set(submittedChallans.map((c) => c.id)), [submittedChallans])

  const allChallans = useMemo<Challan[]>(
    () => [...reportedChallans, ...MOCK_CHALLANS].filter((c) => !submittedIdSet.has(c.id)),
    [reportedChallans, submittedIdSet]
  )

  // Sync the page's mock list into the global store so PaymentPage can read it.
  // On first visit, pre-select all pending challans. On return-navigation, keep
  // the user's prior selection and add any newly-added pending challans to it.
  useEffect(() => {
    const pending = MOCK_CHALLANS.filter((c) => !submittedIdSet.has(c.id))
    setChallansInStore(pending)
    const selectableIds = pending.filter((c) => !c.disabled).map((c) => c.id)
    const selectableIdSet = new Set(selectableIds)
    const persistedSet = new Set(useChallanStore.getState().selectedChallanIds)
    if (persistedSet.size === 0) {
      selectAllInStore(selectableIds)
    } else {
      const restored = [...persistedSet].filter((id) => selectableIdSet.has(id))
      const missing = selectableIds.filter((id) => !persistedSet.has(id))
      const next = Array.from(new Set([...restored, ...missing]))
      if (next.length !== persistedSet.size || next.some((id) => !persistedSet.has(id))) {
        selectAllInStore(next)
      }
    }
    // Run once on mount; later edits don't reset selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the global store in sync whenever a new reported challan is appended.
  useEffect(() => {
    if (reportedChallans.length === 0) return
    setChallansInStore(allChallans)
  }, [reportedChallans, allChallans, setChallansInStore])

  useModalA11y(detailChallan !== null, () => setDetailChallan(null))
  useModalA11y(showUnpaidWarning, () => setShowUnpaidWarning(false))
  useModalA11y(showMissingModal, () => closeMissingModal())
  useModalA11y(showMissingInfo, () => setShowMissingInfo(false))
  useModalA11y(showSubmittedInfo, () => setShowSubmittedInfo(false))
  useModalA11y(tabInfo !== null, () => setTabInfo(null))
  useModalA11y(showChangeVehicleModal, () => setShowChangeVehicleModal(false))

  const handleCheckAnotherVehicle = () => {
    const vn = newVehicleInput.trim().toUpperCase()
    if (!vn) {
      setNewVehicleError('Please enter a vehicle number')
      return
    }
    if (vn.length < 4) {
      setNewVehicleError('Please enter a valid vehicle number')
      return
    }
    setNewVehicleError('')
    setShowChangeVehicleModal(false)
    setNewVehicleInput('')
    navigate(`/loading?vehicle=${encodeURIComponent(vn)}`)
  }

  const filteredChallans = useMemo(() => {
    const query = searchQuery.trim().toUpperCase()
    const base = allChallans.filter(
      (c) => (activeFilter === 'all' || c.type === activeFilter) && (!query || c.challanNumber.toUpperCase().includes(query))
    )
    // Keep disabled (non-payable) challans at the bottom while preserving original order otherwise.
    return [...base].sort((a, b) => Number(!!a.disabled) - Number(!!b.disabled))
  }, [activeFilter, allChallans, searchQuery])

  // Use Set for O(1) lookups (js-set-map-lookups)
  const selectedIdsSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const totalAmount = useMemo(
    () => filteredChallans.filter((c) => selectedIdsSet.has(c.id)).reduce((sum, c) => sum + c.amount, 0),
    [selectedIdsSet, filteredChallans]
  )

  const selectableFilteredChallans = useMemo(
    () => filteredChallans.filter((c) => !c.disabled),
    [filteredChallans]
  )
  const isAllSelected =
    selectableFilteredChallans.length > 0 &&
    selectableFilteredChallans.every((c) => selectedIdsSet.has(c.id))

  const copyChallanNumber = async (challanNumber: string) => {
    try {
      await navigator.clipboard.writeText(challanNumber)
      toast.success('Challan number copied')
    } catch {
      toast.error('Could not copy challan number')
    }
  }

  const toggleChallan = (id: string) => {
    toggleChallanInStore(id)
  }

  // Only touches the challans visible under the current filter/search.
  const toggleSelectAll = () => {
    const visibleIds = new Set(selectableFilteredChallans.map((c) => c.id))
    if (isAllSelected) {
      selectAllInStore(selectedIds.filter((id) => !visibleIds.has(id)))
    } else {
      selectAllInStore(Array.from(new Set([...selectedIds, ...visibleIds])))
    }
  }

  const handleProceed = () => {
    if (selectedIds.length === 0) {
      toast.warning('Please select at least one challan to proceed')
      return
    }
    if (!isAllSelected) {
      setShowUnpaidWarning(true)
      return
    }
    navigate('/payment')
  }

  const handleContinueWithSelected = () => {
    setShowUnpaidWarning(false)
    navigate('/payment')
  }

  const handlePayAll = () => {
    selectAllInStore(selectableFilteredChallans.map((c) => c.id))
    setShowUnpaidWarning(false)
    navigate('/payment')
  }

  const closeMissingModal = () => {
    if (missingSubmitting) return
    setShowMissingModal(false)
    setMissingFile(null)
    setMissingChallanNo('')
    setMissingOffence('')
    setMissingLocation('')
    setMissingDragOver(false)
  }

  const handleMissingFile = (file: File | null) => {
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Please upload a PDF document')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be under 10 MB')
      return
    }
    setMissingFile(file)
  }

  const handleMissingSubmit = () => {
    if (!missingFile) {
      toast.warning('Please attach your challan document')
      return
    }
    setMissingSubmitting(true)
    setTimeout(() => {
      const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      const challanNo = missingChallanNo.trim() || `REPORTED-${Date.now().toString().slice(-10)}`
      const offence = missingOffence.trim()
      const location = missingLocation.trim()
      const newChallan: Challan = {
        id: `reported-${Date.now()}`,
        challanNumber: challanNo,
        amount: 0,
        violation: offence || '—',
        date: today,
        location: location || '—',
        type: 'online',
        pendingSince: 'Just submitted',
        reportedByUser: true,
      }
      setReportedChallans((prev) => [newChallan, ...prev])
      setMissingSubmitting(false)
      setShowMissingModal(false)
      setMissingFile(null)
      setMissingChallanNo('')
      setMissingOffence('')
      setMissingLocation('')
      setMissingDragOver(false)
      toast.success('Challan added — pending verification by our team.')
    }, 900)
  }

  return (
    <PageTransition>
      <div className="bg-[#F6F8FC] min-h-[calc(100vh-5rem)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-6">
          {/* Sidebar */}
          <aside className="md:sticky md:top-24 md:self-start md:min-h-[calc(100vh-8rem)] md:pr-5 md:border-r md:border-slate-200">
            <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible bg-white md:bg-transparent rounded-2xl p-1.5 md:p-0">
              {SIDEBAR_TABS.map(({ tab, label, icon: Icon }) => {
                const count = tab === 'in-progress' ? inProgressChallans.length : tab === 'paid' ? MOCK_PAID_CHALLANS.length : null
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      'flex-1 md:flex-none flex items-center gap-3.5 px-4 py-4 rounded-2xl text-base font-medium whitespace-nowrap md:whitespace-normal text-left transition-colors',
                      activeTab === tab ? 'bg-blue-100/70 text-blue-800 font-semibold' : 'text-slate-700 hover:bg-white'
                    )}
                  >
                    <Icon className="w-6 h-6 flex-shrink-0" />
                    <span className="flex-1 leading-tight">{label}</span>
                    {count !== null && (
                      <span className="text-xs font-semibold min-w-7 h-7 px-2 inline-flex items-center justify-center rounded-full bg-slate-100 text-slate-600">
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </aside>

          {/* Main Content */}
          <div className="min-w-0 space-y-5">
            {/* Vehicle being checked */}
            <div className="relative overflow-hidden bg-gradient-to-r from-[#D3E4FD] via-[#E2ECFC] to-[#D8E6FB] rounded-2xl border border-[#C9DBF8] shadow-sm">
              <img
                src="/images/dash-hero.png"
                alt=""
                className="absolute right-0 top-0 h-full w-[55%] sm:w-[52%] object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_35%)]"
              />
              <div className="relative p-5 sm:p-6">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <img src="/images/govt-verified-badge.png" alt="" className="w-5 h-5" />
                  Vehicle Number
                </p>
                <p className="mt-1.5 font-display text-[28px] md:text-[32px] leading-tight font-bold tracking-wide text-slate-900" title={vehicle}>
                  {vehicle}
                </p>
                <button
                  onClick={() => setShowChangeVehicleModal(true)}
                  className="absolute top-5 right-5 sm:top-6 sm:right-6 px-4 py-2 rounded-full bg-white text-xs sm:text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-50 transition-colors whitespace-nowrap"
                >
                  Check Another Vehicle
                </button>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-sm sm:text-base font-bold whitespace-nowrap">
                    <BadgeCheck className="w-5 h-5" aria-hidden="true" />
                    100% Verified Data
                  </span>
                </div>
              </div>
            </div>

            {/* Search, then type filter (left) and Select All (right) */}
            {activeTab === 'pending' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2.5 focus-within:border-blue-400">
                  <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by challan number..."
                    aria-label="Search by challan number"
                    className="flex-1 min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-400"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 bg-white rounded-full border border-slate-200 p-1 overflow-x-auto">
                    {FILTERS.map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setActiveFilter(filter)}
                        className={cn(
                          'px-3 sm:px-6 py-2 rounded-full text-[13px] sm:text-sm font-semibold whitespace-nowrap transition-colors',
                          activeFilter === filter ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-50'
                        )}
                      >
                        {FILTER_LABELS[filter]} ({filter === 'all' ? allChallans.length : allChallans.filter((c) => c.type === filter).length})
                      </button>
                    ))}
                  </div>
                  {state !== 'loading' && state !== 'error' && selectableFilteredChallans.length > 0 && (
                    <label className="flex flex-shrink-0 items-center gap-2 cursor-pointer text-[13px] sm:text-sm font-semibold text-slate-800 min-h-11">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all challans"
                        className="peer sr-only"
                      />
                      <span className="w-5 h-5 rounded-md border-2 border-blue-300 bg-white peer-checked:bg-blue-700 peer-checked:border-blue-700 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 flex items-center justify-center transition-colors">
                        <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />
                      </span>
                      {t.status.selectAll}
                    </label>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'pending' ? (
              <>
                {state === 'loading' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <SkeletonCard key={i} />
                    ))}
                  </div>
                ) : state === 'error' ? (
                  <div className="bg-white rounded-2xl border border-border">
                    <ErrorState onRetry={retry} />
                  </div>
                ) : filteredChallans.length === 0 || state === 'empty' ? (
                  <div className="bg-white rounded-2xl border border-border">
                    <EmptyState
                      icon={CircleCheck}
                      title="No pending challans"
                      description="Nothing matches here. Try another search or filter, or check another vehicle."
                      action={{ label: 'Check Another Vehicle', onClick: () => setShowChangeVehicleModal(true) }}
                    />
                  </div>
                ) : (
                  <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredChallans.map((challan) => {
                      const court = challan.type === 'court'
                      const selected = selectedIdsSet.has(challan.id)
                      return (
                        <div
                          key={challan.id}
                          className={cn(
                            'rounded-2xl border p-5 flex flex-col shadow-[0_2px_10px_rgba(15,42,92,0.06)] transition-shadow',
                            court && !challan.disabled
                              ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white'
                              : 'border-[#E4E4E4] bg-white',
                            challan.disabled ? 'opacity-70' : 'hover:shadow-md'
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <label className={cn('relative inline-flex', challan.disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleChallan(challan.id)}
                                  disabled={challan.disabled}
                                  aria-label={`Select challan ${challan.challanNumber}`}
                                  className="peer sr-only"
                                />
                                <span className={cn(
                                  'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400',
                                  challan.disabled ? 'bg-slate-100 border-slate-200' : court
                                    ? 'border-orange-300 bg-white peer-checked:bg-orange-500 peer-checked:border-orange-500'
                                    : 'border-blue-300 bg-white peer-checked:bg-blue-700 peer-checked:border-blue-700'
                                )}>
                                  {!challan.disabled && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
                                </span>
                              </label>
                              <span className={cn(
                                'text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-md',
                                court ? 'bg-orange-100 text-orange-600' : 'bg-blue-100/70 text-blue-700'
                              )}>
                                {court ? t.status.courtChallan : t.status.onlineChallan}
                              </span>
                              {challan.reportedByUser && (
                                <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-md bg-amber-100 text-amber-700">Added by you</span>
                              )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 whitespace-nowrap">
                              <span className="font-mono tracking-tight">{challan.challanNumber}</span>
                              <button
                                type="button"
                                onClick={() => copyChallanNumber(challan.challanNumber)}
                                aria-label={`Copy challan number ${challan.challanNumber}`}
                                className="-m-1 p-1 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          </div>

                          <div className="mt-4">
                            <div className="min-w-0">
                              <p className="font-display text-[26px] leading-none font-bold text-slate-900 tabular-nums">
                                ₹{challan.amount.toLocaleString('en-IN')}
                              </p>
                              <p className="mt-2 text-sm text-slate-700 line-clamp-2 leading-snug" title={challan.violation}>{challan.violation}</p>
                              {challan.disabled && <p className="mt-1.5 text-xs font-medium text-slate-500">Not payable online</p>}
                            </div>
                          </div>

                          <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                            <div className="min-w-0 flex items-center gap-4 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                <CalendarDays className="w-3.5 h-3.5" />
                                {challan.date}
                              </span>
                              <span className="inline-flex items-center gap-1.5 min-w-0" title={challan.location}>
                                <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="truncate">{truncateWords(challan.location, 3)}</span>
                              </span>
                            </div>
                            <button
                              onClick={() => setDetailChallan(challan)}
                              className={cn(
                                'flex-shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold bg-white transition-colors',
                                court ? 'border-[#E4E4E4] text-slate-800 hover:bg-orange-50' : 'border-[#E4E4E4] text-blue-700 hover:bg-blue-50'
                              )}
                            >
                              {t.status.viewDetails}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  </>
                )}

                {/* Pledge & checkout bar */}
                {state !== 'loading' && (
                  <div className="sticky bottom-4 z-40 flex flex-col sm:flex-row sm:items-center gap-4 bg-white rounded-2xl border border-slate-200 shadow-lg px-5 py-4">
                    <div className="flex items-center gap-3 sm:pr-6 sm:border-r border-slate-200">
                      <span className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                        <Gift className="w-7 h-7 text-orange-500" />
                      </span>
                      <div>
                        <p className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">10-Day Express<br />Resolution</p>
                      </div>
                    </div>
                    <div className="flex-1 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm text-slate-500">Total Challan Amount</p>
                        <p className="font-display text-2xl sm:text-[28px] font-bold text-slate-900 tabular-nums">₹{totalAmount.toLocaleString('en-IN')}</p>
                      </div>
                      <button
                        onClick={handleProceed}
                        className="inline-flex items-center gap-2 px-7 sm:px-9 py-3.5 rounded-full bg-[#0D2C6B] text-white font-semibold hover:bg-[#0A2356] transition-colors"
                      >
                        Check &amp; Pay
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : activeTab === 'in-progress' ? (
              <>
                {inProgressChallans.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-border">
                    <EmptyState
                      icon={Hourglass}
                      title="No challans in progress"
                      description="Challans you submit for ChallanPay to resolve will appear here while we work on them."
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-36 md:pb-0">
                    {inProgressChallans.map((challan) => (
                      <div
                        key={challan.id}
                        className={cn(
                          'rounded-2xl border p-5 flex flex-col shadow-[0_2px_10px_rgba(15,42,92,0.06)] hover:shadow-md transition-shadow',
                          challan.type === 'court' ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white' : 'border-[#E4E4E4] bg-white'
                        )}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className={cn(
                            'text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-md',
                            challan.type === 'court' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100/70 text-blue-700'
                          )}>
                            {challan.type === 'court' ? t.status.courtChallan : t.status.onlineChallan}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setShowSubmittedInfo(true)}
                              aria-label="What does this status mean?"
                              className="inline-flex items-center justify-center -m-1 p-1 rounded-full text-amber-700 hover:text-amber-800 transition-colors cursor-pointer"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            Submitted &amp; under process
                          </span>
                        </div>

                        <div className="mt-4">
                          <p className="font-display text-[26px] leading-none font-bold text-slate-900 tabular-nums">
                            ₹{challan.amount.toLocaleString('en-IN')}
                          </p>
                          <p className="mt-2 text-sm text-slate-700 line-clamp-2 leading-snug" title={challan.violation}>{challan.violation}</p>
                        </div>

                        <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex items-center gap-4 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                              <CalendarDays className="w-3.5 h-3.5" />
                              {challan.date}
                            </span>
                            <span className="inline-flex items-center gap-1.5 min-w-0" title={challan.location}>
                              <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                              <span className="truncate">{truncateWords(challan.location, 3)}</span>
                            </span>
                          </div>
                          <button
                            onClick={() => navigate(`/track-status?challan=${encodeURIComponent(challan.challanNumber)}`)}
                            className={cn(
                              'flex-shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E4E4E4] text-xs font-semibold bg-white transition-colors',
                              challan.type === 'court' ? 'text-slate-800 hover:bg-orange-50' : 'text-blue-700 hover:bg-blue-50'
                            )}
                          >
                            Track Status
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                {state === 'loading' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <SkeletonCard key={i} />
                    ))}
                  </div>
                ) : state === 'error' ? (
                  <div className="bg-white rounded-2xl border border-border">
                    <ErrorState onRetry={retry} />
                  </div>
                ) : MOCK_PAID_CHALLANS.length === 0 || state === 'empty' ? (
                  <div className="bg-white rounded-2xl border border-border">
                    <EmptyState
                      icon={Inbox}
                      title="No paid challans yet"
                      description="Once you settle a challan, it will appear here for your records."
                    />
                  </div>
                ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {MOCK_PAID_CHALLANS.map((challan) => (
                    <div
                      key={challan.id}
                      className={cn(
                          'rounded-2xl border p-5 flex flex-col shadow-[0_2px_10px_rgba(15,42,92,0.06)] hover:shadow-md transition-shadow',
                          challan.type === 'court' ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white' : 'border-[#E4E4E4] bg-white'
                        )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className={cn(
                            'text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-md',
                            challan.type === 'court' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100/70 text-blue-700'
                          )}>
                            {challan.type === 'court' ? t.status.courtChallan : t.status.onlineChallan}
                          </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
                          <CircleCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.status.paidOn} {challan.paidOn}
                        </span>
                      </div>

                      <div className="mt-4">
                        <p className="font-display text-[26px] leading-none font-bold text-slate-900 tabular-nums">
                          ₹{challan.amount.toLocaleString('en-IN')}
                        </p>
                        <p className="mt-2 text-sm text-slate-700 line-clamp-2 leading-snug" title={challan.violation}>{challan.violation}</p>
                      </div>

                      <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <CalendarDays className="w-3.5 h-3.5" />
                            {challan.date}
                          </span>
                          <span className="inline-flex items-center gap-1.5 min-w-0" title={challan.location}>
                            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="truncate">{truncateWords(challan.location, 3)}</span>
                          </span>
                        </div>
                        {challan.paidViaChallanPay && (
                          <span className="flex-shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E4E4E4] text-xs font-semibold text-slate-800 bg-white whitespace-nowrap">
                            <BadgeCheck className="w-4 h-4 text-success" aria-hidden="true" />
                            Paid on ChallanPay
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      </div>
      {/* Challan Detail Modal */}
      {detailChallan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setDetailChallan(null)}
        >
          <div
            className="relative w-full max-w-md bg-gray-100 rounded-2xl border border-border shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-2.5 bg-white border-b border-border">
              <h3 className="font-display text-base font-bold text-text-primary">{t.status.challanDetails}</h3>
              <button
                onClick={() => setDetailChallan(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Inner receipt card */}
            <div className="p-4">
              <div className="rounded-xl bg-white receipt-zigzag-top border border-border shadow-md">
                {/* Banner */}
                <div className="text-text-primary px-6 pt-7 pb-3">
                  <p className="text-base font-bold font-mono break-all">#{detailChallan.challanNumber}</p>
                </div>

                <div className="px-6 pb-5 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="font-display text-2xl font-bold text-text-primary">
                    ₹{detailChallan.amount.toLocaleString('en-IN')}
                  </span>
                  <span className={cn(
                    'text-[10px] font-bold uppercase px-2 py-0.5 rounded-full',
                    detailChallan.type === 'online' ? 'bg-info/10 text-info' : 'bg-warning/10 text-warning'
                  )}>
                    {detailChallan.type === 'online' ? t.status.onlineChallan : t.status.courtChallan}
                  </span>
                </div>
                <hr className="border-border" />
                <div className="flex items-center gap-3 rounded-xl bg-red-50 px-4 py-3">
                  <Clock className="w-6 h-6 text-red-600 flex-shrink-0" />
                  <div>
                    <p className="font-display text-base font-bold text-red-600 leading-tight">Payment Pending</p>
                    <p className="text-sm text-red-600 leading-snug">{t.status.pendingSince} {detailChallan.pendingSince}</p>
                  </div>
                </div>
                <hr className="border-border" />
                {[
                  { label: t.status.violation, value: detailChallan.violation },
                  { label: 'Challan Date', value: detailChallan.date },
                  { label: t.status.location, value: detailChallan.location },
                ].map(({ label, value }) => (
                  <div key={label} className="space-y-1">
                    <p className="text-xs text-text-secondary">{label}</p>
                    <p className="text-sm font-semibold text-text-primary leading-snug">{value}</p>
                  </div>
                ))}
                </div>
              </div>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Challan Details\n\nChallan No: #${detailChallan.challanNumber}\nAmount: ₹${detailChallan.amount.toLocaleString('en-IN')}\nViolation: ${detailChallan.violation}\nDate: ${detailChallan.date}\nLocation: ${detailChallan.location}\nType: ${detailChallan.type} Challan\nStatus: Pending since ${detailChallan.pendingSince}\n\nCheck & pay your challans on ChallanPay`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 w-full flex items-center justify-center gap-2 py-3 bg-[#25D366] hover:bg-[#1fb855] text-white font-semibold rounded-xl transition-colors text-sm"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                {t.status.shareOnWhatsApp}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Report Missing Challan Modal */}
      {showMissingModal && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={closeMissingModal}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h3 className="font-display text-base font-bold text-text-primary">Report Missing Challan</h3>
              <button
                onClick={closeMissingModal}
                aria-label="Close"
                disabled={missingSubmitting}
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-text-secondary">
                Have a challan that isn't showing here? Upload a clear PDF and we'll verify and add it.
              </p>

              <div>
                <label htmlFor="missing-challan-no" className="text-xs font-medium text-text-secondary">
                  Challan number <span className="text-text-light">(optional)</span>
                </label>
                <input
                  id="missing-challan-no"
                  type="text"
                  value={missingChallanNo}
                  onChange={(e) => setMissingChallanNo(e.target.value.toUpperCase())}
                  placeholder="e.g. UP4083823062711..."
                  className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono border border-border rounded-xl outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 bg-white"
                />
              </div>

              {!missingFile ? (
                <label
                  htmlFor="missing-challan-file"
                  onDragOver={(e) => { e.preventDefault(); setMissingDragOver(true) }}
                  onDragLeave={() => setMissingDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setMissingDragOver(false)
                    handleMissingFile(e.dataTransfer.files?.[0] ?? null)
                  }}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 cursor-pointer transition-colors text-center',
                    missingDragOver ? 'border-primary bg-primary/5' : 'border-border bg-gray-50 hover:border-primary/40 hover:bg-primary/5'
                  )}
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-sm font-medium text-text-primary">Click to upload or drag and drop</p>
                  <p className="text-xs text-text-light">PDF only · up to 10 MB</p>
                  <input
                    id="missing-challan-file"
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => handleMissingFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-gray-50 px-3 py-2.5">
                  <div className="w-9 h-9 rounded-lg bg-white border border-border flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-text-primary truncate" title={missingFile.name}>{missingFile.name}</p>
                    <p className="text-xs text-text-light">{(missingFile.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMissingFile(null)}
                    aria-label="Remove file"
                    disabled={missingSubmitting}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-text-light hover:text-text-primary hover:bg-white transition-colors disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeMissingModal}
                  disabled={missingSubmitting}
                  className="flex-1 py-3 rounded-xl border border-border text-text-primary font-medium text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleMissingSubmit}
                  disabled={missingSubmitting || !missingFile}
                  className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:hover:bg-primary flex items-center justify-center gap-2"
                >
                  {missingSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {missingSubmitting ? 'Submitting…' : 'Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Consent popup — shown over the loading skeleton */}
      {showConsent && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="consent-title"
        >
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl px-6 pt-7 pb-6 text-center">
            <h3 id="consent-title" className="font-display text-lg font-bold text-text-primary mb-3">
              Before you continue
            </h3>
            <p className="text-sm text-text-secondary leading-relaxed">
              ChallanPay is an independent challan assistance platform and is not a government website or entity. I
              acknowledge that the services are privately provided and voluntarily choose to avail them.
            </p>
            <button
              type="button"
              onClick={acceptConsent}
              className="w-full mt-6 flex items-center justify-center gap-2 bg-[#0D2C6B] hover:bg-[#0A2356] text-white font-display font-semibold py-4 rounded-xl transition-colors text-sm"
            >
              I Acknowledge &amp; Accept
            </button>
          </div>
        </div>
      )}

      {/* Unpaid Challans Warning Modal */}
      {showUnpaidWarning && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowUnpaidWarning(false)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowUnpaidWarning(false)}
              aria-label="Close"
              className="absolute top-2 right-2 z-10 w-11 h-11 rounded-full bg-white/80 flex items-center justify-center text-gray-500 hover:bg-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Warning header */}
            <div className="bg-gradient-to-b from-amber-50 via-amber-50/50 to-white pt-8 pb-3 px-6 text-center">
              <div className="text-5xl mb-3">⚠️</div>
              <h3 className="font-display text-xl font-bold text-text-primary mb-1">
                Some challans are still unpaid
              </h3>
              <p className="text-sm text-text-secondary">
                You've selected only a few challans while others remain pending.
              </p>
            </div>

            {/* Consequence list */}
            <div className="px-6 pt-2 pb-6">
              <div className="space-y-2.5 mb-6">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50/80">
                  <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <Coins className="w-4 h-4 text-red-500" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">Attract additional penalties</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50/80">
                  <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <FileWarning className="w-4 h-4 text-red-500" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">Lead to legal notices</span>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50/80">
                  <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <Gavel className="w-4 h-4 text-red-500" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">Require court appearance</span>
                </div>
              </div>

              {/* Pay All button */}
              <button
                onClick={handlePayAll}
                className="w-full py-3.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                Pay All Challans
              </button>

              {/* Continue with Selected link */}
              <button
                onClick={handleContinueWithSelected}
                className="w-full py-3 text-text-secondary font-medium text-sm hover:text-text-primary transition-colors mt-1"
              >
                Continue with Selected
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Why can challans be missed? Info Modal */}
      {showMissingInfo && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowMissingInfo(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="missing-info-title"
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-border gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Info className="w-4 h-4 text-primary" />
                </div>
                <h3 id="missing-info-title" className="font-display text-base font-bold text-text-primary">
                  Why can challans be missed?
                </h3>
              </div>
              <button
                onClick={() => setShowMissingInfo(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm text-text-secondary leading-relaxed">
                A few challans may be missed because of incomplete data received from the government source, sync delays, or temporary processing issues.
              </p>
              <button
                onClick={() => {
                  setShowMissingInfo(false)
                  setShowMissingModal(true)
                }}
                className="mt-5 w-full py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                Report a Missing Challan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submitted Challan Info Modal */}
      {showSubmittedInfo && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowSubmittedInfo(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="submitted-info-title"
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-border gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <Info className="w-4 h-4 text-amber-700" />
                </div>
                <h3 id="submitted-info-title" className="font-display text-base font-bold text-text-primary">
                  Challan In Progress
                </h3>
              </div>
              <button
                onClick={() => setShowSubmittedInfo(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm text-text-secondary leading-relaxed">
                This challan has been submitted to the ChallanPay team. Please sit back and relax. Your challan will be closed within the specified timeline.
              </p>
              <button
                onClick={() => setShowSubmittedInfo(false)}
                className="mt-5 w-full py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Tab Info Modal */}
      {tabInfo !== null && (() => {
        const content: Record<Tab, { title: string; description: string; accent: 'primary' | 'amber' | 'success' }> = {
          'pending': {
            title: t.status.pendingChallans,
            description: 'Unpaid challans currently active against your vehicle. Select any to begin payment or get help resolving them through ChallanPay.',
            accent: 'primary',
          },
          'in-progress': {
            title: t.status.inProgressChallans,
            description: 'Challans submitted to the ChallanPay team that are being actively processed. Track each one’s progress in real time — they’ll move to Closed once completed.',
            accent: 'amber',
          },
          'paid': {
            title: t.status.paidChallans,
            description: 'Challans that have been fully closed and settled. They are stored here for your records.',
            accent: 'success',
          },
        }
        const c = content[tabInfo]
        const accentBg = c.accent === 'primary' ? 'bg-primary/10' : c.accent === 'amber' ? 'bg-amber-100' : 'bg-success/10'
        const accentText = c.accent === 'primary' ? 'text-primary' : c.accent === 'amber' ? 'text-amber-700' : 'text-success'
        return (
          <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setTabInfo(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tab-info-title"
          >
            <div
              className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-border gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={cn('w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0', accentBg)}>
                    <Info className={cn('w-4 h-4', accentText)} />
                  </div>
                  <h3 id="tab-info-title" className="font-display text-base font-bold text-text-primary">
                    {c.title}
                  </h3>
                </div>
                <button
                  onClick={() => setTabInfo(null)}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5">
                <p className="text-sm text-text-secondary leading-relaxed">
                  {c.description}
                </p>
                <button
                  onClick={() => setTabInfo(null)}
                  className="mt-5 w-full py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Check Another Vehicle Modal */}
      {showChangeVehicleModal && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
          onClick={() => setShowChangeVehicleModal(false)}
        >
          <div
            className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden pb-[env(safe-area-inset-bottom)] sm:pb-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h3 className="font-display text-base font-bold text-text-primary">Check Another Vehicle</h3>
              <button
                onClick={() => setShowChangeVehicleModal(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div>
                <label htmlFor="change-vehicle-number" className="font-display text-base font-medium text-text-primary">
                  Vehicle Number
                </label>
                <div
                  className={cn(
                    'mt-1.5 flex items-center bg-[#F7F8FA] border-2 rounded-[14px] overflow-hidden focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(8,145,178,0.1)] transition-all',
                    newVehicleError ? 'border-red-400' : 'border-[#E5E7EB]'
                  )}
                >
                  <input
                    id="change-vehicle-number"
                    type="text"
                    value={newVehicleInput}
                    onChange={(e) => { setNewVehicleInput(e.target.value.toUpperCase()); setNewVehicleError('') }}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCheckAnotherVehicle() }}
                    placeholder="e.g. UP32 GJ 4083"
                    autoFocus
                    maxLength={12}
                    aria-invalid={newVehicleError ? true : undefined}
                    aria-describedby={newVehicleError ? 'change-vehicle-error' : undefined}
                    className="flex-1 px-4 py-3.5 text-base font-body font-medium text-text-primary placeholder:text-gray-500 placeholder:normal-case outline-none bg-transparent uppercase tracking-wider"
                  />
                </div>
                {newVehicleError && (
                  <p id="change-vehicle-error" role="alert" className="text-xs text-red-500 mt-1.5">
                    {newVehicleError}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleCheckAnotherVehicle}
                className="w-full flex items-center justify-center gap-2 py-4 px-6 bg-primary hover:bg-primary-dark text-white font-display font-semibold rounded-[14px] transition-colors text-base"
              >
                Check Challans
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  )
}
