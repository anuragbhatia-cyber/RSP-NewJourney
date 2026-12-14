import { useState, useMemo } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router'
import confetti from 'canvas-confetti'
import { toast } from 'sonner'
import { Gift, ArrowLeft, ArrowRight, X, ChevronDown, ChevronUp, Info, Check, Clock, TicketPercent, ChevronRight, BadgeCheck, Coins, Sparkles, HeartHandshake, ShieldCheck, Landmark, Car, FileText, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PageTransition } from '@/components/shared/PageTransition'
import { Skeleton } from '@/components/shared/Skeleton'
import { useTranslation } from '@/hooks/useTranslation'
import { useModalA11y } from '@/hooks/useModalA11y'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { usePageState } from '@/hooks/usePageState'
import {
  useChallanStore,
  ONLINE_CONVENIENCE_FEE,
  COURT_CONVENIENCE_FEE,
  EXPRESS_CONVENIENCE_FEE,
  PLEDGE_REWARD,
} from '@/stores/challanStore'

const formatINR = (n: number) => n.toLocaleString('en-IN')

const CREDIT_AVAILABLE_COINS = 600
const CREDIT_USABLE_COINS = 540
const CREDIT_EXPIRING_COINS = 300
const CREDIT_EXPIRY_LABEL = '27 Sep'
const CREDIT_CAP_PCT = 0.10
// Temporarily hide the ChallanPay Credit block; flip to true to restore.
const SHOW_CREDIT_CARD = false

// Road Safety coupon — replaces the legacy pledge checkbox + reward banner.
// In production the Total Reward comes from the Reward Engine. For this demo
// we scale the reward off the court-portion of the cart with a floor at the
// legacy PLEDGE_REWARD so small carts still see ₹1,000.
const ROAD_SAFETY_CODE = 'ROADSAFETY'
const ROAD_SAFETY_MIN_CART = 2000 // NCV demo threshold
const ROAD_SAFETY_MARGIN_PCT = 0.25
const LOTS247_SERVICE_NAME = 'LOTS247 Subscription'
const LOTS247_DURATION_LABEL = '12 months'
const LOTS247_SERVICE_VALUE = 500
const LOTS247_CUSTOMER_PRICE = 250
const LOTS247_BENEFITS: string[] = [
  '24×7 pan-India roadside assistance',
  'Towing, battery jumpstart, flat-tyre & fuel delivery',
  'Up to 50 km free towing per request',
  'Access to LOTS247 trusted partner network',
]

type Coupon = {
  id: string
  code: string
  title: string
  description: string
  discount: number
  minAmount?: number
  tag?: string
  validFrom: string
  validTo: string
  disabled?: boolean
  disabledReason?: string
}

const COUPONS: Coupon[] = [
  {
    id: 'FIRST100',
    code: 'FIRST100',
    title: 'Flat ₹100 off',
    description: 'Welcome bonus on your first payment.',
    discount: 100,
    validFrom: '01 Sep 2026',
    validTo: '31 Dec 2026',
  },
  {
    id: 'SAVE500',
    code: 'SAVE500',
    title: '₹500 off',
    description: 'On payments above ₹5,000.',
    discount: 500,
    minAmount: 5000,
    validFrom: '15 Sep 2026',
    validTo: '31 Oct 2026',
    disabled: true,
    disabledReason: 'Not applicable on this order',
  },
  {
    id: 'PAYFAST300',
    code: 'PAYFAST300',
    title: 'Flat ₹300 off',
    description: 'Limited-time offer on all challans.',
    discount: 300,
    validFrom: '20 Sep 2026',
    validTo: '20 Oct 2026',
  },
  {
    id: 'XPRESS750',
    code: 'XPRESS750',
    title: '₹750 off',
    description: 'On payments above ₹8,000.',
    discount: 750,
    minAmount: 8000,
    validFrom: '01 Sep 2026',
    validTo: '30 Nov 2026',
    disabled: true,
    disabledReason: 'Valid only on Xpress payments',
  },
]

export function PaymentPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const availableCoupons = searchParams.get('coupons') === 'empty' ? [] : COUPONS
  // Variant without the LOTS247 subscription — reward is the only coupon item.
  const showSubscription = location.pathname !== '/challan/nosubscription'

  const challans = useChallanStore((s) => s.challans)
  const selectedChallanIds = useChallanStore((s) => s.selectedChallanIds)
  const resolutionMethod = useChallanStore((s) => s.resolutionMethod)
  const recordTransaction = useChallanStore((s) => s.recordTransaction)
  const markSubmitted = useChallanStore((s) => s.markSubmitted)
  const { state: pageState } = usePageState()

  // Challans opted OUT of Express (10d) — default: all eligible court challans start in Regular
  const [regularIds, setRegularIds] = useState<Set<string>>(() => {
    const idSet = new Set(selectedChallanIds)
    return new Set(
      challans
        .filter((c) => idSet.has(c.id) && c.type === 'court' && c.expressEligible !== false)
        .map((c) => c.id),
    )
  })
  const toggleRowExpress = (id: string) =>
    setRegularIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const selectedChallans = useMemo(() => {
    const idSet = new Set(selectedChallanIds)
    return challans
      .filter((c) => idSet.has(c.id))
      .slice()
      .sort((a, b) => (a.type === 'court' ? 0 : 1) - (b.type === 'court' ? 0 : 1))
  }, [challans, selectedChallanIds])

  const effectiveChallans = selectedChallans

  const summary = useMemo(() => {
    const online = effectiveChallans.filter((c) => c.type === 'online')
    const court = effectiveChallans.filter((c) => c.type === 'court')
    const onlineAmount = online.reduce((sum, c) => sum + c.amount, 0)
    const courtAmount = court.reduce((sum, c) => sum + c.amount, 0)

    // Online challans always pay the online convenience fee. Court challans
    // pay a regular fee unless they've opted into Express (10 days).
    const expressCourt = court.filter((c) => c.expressEligible !== false && !regularIds.has(c.id))
    const regularCourt = court.filter((c) => !expressCourt.includes(c))
    const expressCount = expressCourt.length
    const regularCourtCount = regularCourt.length
    const regularCourtAmount = regularCourt.reduce((sum, c) => sum + c.amount, 0)
    const expressCourtAmount = expressCourt.reduce((sum, c) => sum + c.amount, 0)
    const onlineFee = online.length * ONLINE_CONVENIENCE_FEE
    const regularFee = regularCourtCount * COURT_CONVENIENCE_FEE
    const expressFee = expressCount * EXPRESS_CONVENIENCE_FEE
    const totalFee = onlineFee + regularFee + expressFee
    const subtotal = onlineAmount + courtAmount + totalFee

    return {
      onlineCount: online.length,
      courtCount: court.length,
      onlineAmount,
      courtAmount,
      onlineFee,
      regularCourtCount,
      regularCourtAmount,
      regularFee,
      expressCount,
      expressCourtAmount,
      expressFee,
      totalFee,
      subtotal,
    }
  }, [effectiveChallans, regularIds])

  const isPremium = resolutionMethod === 'premium'
  const displaySummary = summary

  const [roadSafetyApplied, setRoadSafetyApplied] = useState(true)
  const [showBenefits, setShowBenefits] = useState(false)
  const [showCouponSheet, setShowCouponSheet] = useState(false)
  const [appliedCouponId, setAppliedCouponId] = useState<string | null>(null)
  const [legalChargesInfo, setLegalChargesInfo] = useState<'online' | 'court' | null>(null)
  const [showIneligibleInfo, setShowIneligibleInfo] = useState(false)
  const [showExpressIneligibleInfo, setShowExpressIneligibleInfo] = useState(false)
  const [showAllIneligible, setShowAllIneligible] = useState(false)
  const [showOnlineChallans, setShowOnlineChallans] = useState(false)
  const [creditEnabled, setCreditEnabled] = useState(false)

  // Road Safety reward — eligibility, Total Reward (demo-only), and the two
  // line items the customer sees (Reward + LOTS247 membership).
  const regularCourtPortion = displaySummary.regularCourtAmount + displaySummary.regularFee
  const totalReward = useMemo(() => {
    const scaled = Math.round(regularCourtPortion * ROAD_SAFETY_MARGIN_PCT)
    return Math.max(PLEDGE_REWARD, scaled)
  }, [regularCourtPortion])
  const configuredServiceOffer = showSubscription
    ? LOTS247_SERVICE_VALUE - LOTS247_CUSTOMER_PRICE
    : 0
  const serviceOffer = Math.min(configuredServiceOffer, totalReward)
  const rewardAmount = Math.max(0, totalReward - serviceOffer)
  const roadSafetyEligible =
    !isPremium &&
    displaySummary.regularCourtCount > 0 &&
    displaySummary.expressCount === 0 &&
    displaySummary.subtotal >= ROAD_SAFETY_MIN_CART
  const roadSafetyActive = roadSafetyApplied && roadSafetyEligible
  const subtotalAfterReward = roadSafetyActive
    ? Math.max(0, displaySummary.subtotal - totalReward)
    : displaySummary.subtotal
  const appliedCoupon = useMemo(
    () => availableCoupons.find((c) => c.id === appliedCouponId) ?? null,
    [appliedCouponId, availableCoupons],
  )
  // Road Safety takes precedence — any other coupon is ignored while it's applied.
  const couponEligible = (c: Coupon) =>
    !c.disabled && subtotalAfterReward >= (c.minAmount ?? 0)
  const couponDiscount =
    !roadSafetyActive && appliedCoupon && couponEligible(appliedCoupon)
      ? Math.min(appliedCoupon.discount, subtotalAfterReward)
      : 0
  const subtotalAfterCoupon = Math.max(0, subtotalAfterReward - couponDiscount)
  const creditCap = Math.floor(subtotalAfterCoupon * CREDIT_CAP_PCT)
  const creditEligibleCoins = Math.min(CREDIT_USABLE_COINS, creditCap || CREDIT_USABLE_COINS)
  const creditApplied = creditEnabled ? Math.min(creditEligibleCoins, subtotalAfterCoupon) : 0
  const payNowTotal = Math.max(0, subtotalAfterCoupon - creditApplied)
  const effectiveChallanIds = useMemo(() => effectiveChallans.map((c) => c.id), [effectiveChallans])
  const selectedCount = effectiveChallanIds.length

  useModalA11y(legalChargesInfo !== null, () => setLegalChargesInfo(null))
  useModalA11y(showIneligibleInfo, () => setShowIneligibleInfo(false))
  useModalA11y(showExpressIneligibleInfo, () => setShowExpressIneligibleInfo(false))
  useModalA11y(showCouponSheet, () => setShowCouponSheet(false))

  const prefersReducedMotion = useReducedMotion()

  const burstConfetti = () => {
    if (prefersReducedMotion) return
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    })
  }

  const applyCoupon = (c: Coupon) => {
    // One coupon at a time — picking a regular coupon drops Road Safety.
    setRoadSafetyApplied(false)
    setShowBenefits(false)
    setAppliedCouponId(c.id)
    burstConfetti()
    toast.success(`Coupon ${c.code} applied 🎉`)
  }

  const applyRoadSafety = () => {
    setAppliedCouponId(null)
    setRoadSafetyApplied(true)
    burstConfetti()
    toast.success('Road Safety coupon applied 🎉')
  }

  const removeRoadSafety = () => {
    setRoadSafetyApplied(false)
    setShowBenefits(false)
    toast.success('Road Safety coupon removed. Prices updated.')
  }

  const otherEligibleCouponsCount = availableCoupons.filter(
    (c) => !c.disabled,
  ).length

  const roadSafetyCard = roadSafetyActive ? (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-3 sm:p-4">
        <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-emerald-50/60 to-white">
          <div className="flex-1 min-w-0 p-4">
            <div className="flex items-start justify-between gap-3">
              <span aria-hidden className="w-11 h-11 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-sm text-text-primary">
                  Road Safety coupon
                </p>
                <p className="text-xs font-semibold text-emerald-600 mt-0.5">
                  {ROAD_SAFETY_CODE} applied · saved ₹{formatINR(totalReward)}
                </p>
              </div>
              <button
                type="button"
                onClick={removeRoadSafety}
                className="flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold bg-white border border-emerald-600 text-emerald-700 hover:bg-emerald-50 transition-colors"
              >
                Remove
              </button>
            </div>

            <div className="my-3 border-t border-dashed border-border" />

            <div className="space-y-2.5">
          {/* Reward card */}
          <div className="flex items-center gap-3 p-3 rounded-xl border border-border/70 bg-white">
            <span
              aria-hidden
              className="flex-shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-amber-100 text-amber-600"
            >
              <HeartHandshake className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold text-sm text-text-primary">Pledge reward</p>
              <p className="text-[11px] font-medium text-text-secondary mt-0.5">
                Applied to follow road safety rules
              </p>
            </div>
            <div className="flex-shrink-0 text-right">
              <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums leading-tight">
                -₹{formatINR(rewardAmount)}
              </p>
            </div>
          </div>

          {/* LOTS247 card — hidden on the /challan/nosubscription variant */}
          {showSubscription && (
          <div className="rounded-xl bg-gradient-to-r from-emerald-50 via-emerald-50/80 to-emerald-100/60 border border-emerald-200/70 overflow-hidden">
            {/* Compact header row */}
            <div
              className="relative p-3 bg-no-repeat"
              style={{
                backgroundImage: "url('/images/lots247-highway.png')",
                backgroundSize: 'auto 100%',
                backgroundPosition: 'right center',
              }}
            >
              {/* Soft left-side fade so text stays readable over the illustration */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to right, rgba(236,253,245,0.98) 0%, rgba(236,253,245,0.85) 45%, rgba(236,253,245,0) 85%)',
                }}
              />

              <div className="relative flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <img
                    src="/images/lots247-logo.png"
                    alt="LOTS247"
                    className="h-6 sm:h-7 w-auto"
                  />
                  <div className="absolute top-0 right-0 flex flex-col items-end gap-0.5 px-2 py-1 rounded-lg bg-white/95 border border-white shadow-[0_2px_6px_rgba(6,78,59,0.12)]">
                    <span className="text-[11px] text-text-light line-through tabular-nums leading-none">
                      ₹{formatINR(LOTS247_SERVICE_VALUE)}
                    </span>
                    <span className="font-display text-base font-extrabold text-emerald-700 tabular-nums leading-none">
                      -₹{formatINR(LOTS247_CUSTOMER_PRICE)}
                    </span>
                  </div>
                  <p className="font-body text-[13px] font-medium text-text-secondary leading-snug">
                    Additional savings &amp; exclusive benefits
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowBenefits((v) => !v)}
                    aria-expanded={showBenefits}
                    className={cn(
                      'mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors',
                      showBenefits
                        ? 'bg-primary/5 border-primary text-primary'
                        : 'bg-white border-border text-primary hover:bg-primary/5',
                    )}
                  >
                    {showBenefits ? 'Hide benefits' : 'View benefits'}
                    {showBenefits ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Expanded benefits */}
            {showBenefits && (
              <div className="px-3 pb-3">
                <div className="rounded-lg bg-white px-3 py-3">
                  <p className="text-xs font-semibold text-text-secondary mb-2.5">
                    {LOTS247_DURATION_LABEL} membership includes
                  </p>
                  <ul className="space-y-1">
                    {LOTS247_BENEFITS.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-[12px] text-text-secondary leading-snug">
                        <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" strokeWidth={3} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
          </div>
        </div>
      </div>
      {otherEligibleCouponsCount > 0 && (
        <button
          type="button"
          onClick={() => setShowCouponSheet(true)}
          className="w-full flex items-center justify-between px-4 sm:px-5 py-2.5 border-t border-border/60 text-xs font-semibold text-primary hover:bg-primary/[0.03] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
        >
          <span>View all {showSubscription ? '2' : '1'} offer{showSubscription ? 's' : ''}</span>
          <ChevronRight className="w-4 h-4" aria-hidden />
        </button>
      )}
    </div>
  ) : null

  const featuredCoupon:
    | Coupon
    | undefined =
    appliedCoupon && couponEligible(appliedCoupon)
      ? appliedCoupon
      : availableCoupons.find((c) => couponEligible(c)) ?? availableCoupons[0]
  const featuredEligible = !!featuredCoupon && couponEligible(featuredCoupon)
  const isFeaturedApplied =
    !!featuredCoupon && appliedCouponId === featuredCoupon.id && featuredEligible
  const otherOffersCount = Math.max(0, availableCoupons.length - 1)

  const couponCard = featuredCoupon ? (
    <div className="bg-white rounded-2xl border border-border/60 overflow-hidden">
      <div className="p-3 sm:p-4">
        <div
          className={cn(
            'flex overflow-hidden rounded-xl border',
            isFeaturedApplied
              ? 'border-primary bg-primary/5'
              : 'border-border/70 bg-white',
          )}
        >
          {/* Left color rail */}
          <div
            aria-hidden
            className={cn(
              'flex-shrink-0 w-2',
              featuredEligible ? 'bg-primary' : 'bg-gray-400',
            )}
          />
          {/* Body */}
          <div className="flex-1 min-w-0 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-bold text-sm text-text-primary tracking-wide">
                    {featuredCoupon.code}
                  </p>
                  {featuredCoupon.tag && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                      {featuredCoupon.tag}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-emerald-600 mt-0.5">
                  {isFeaturedApplied
                    ? `${featuredCoupon.code} applied · saved ₹${formatINR(couponDiscount)}`
                    : `Save ₹${formatINR(featuredCoupon.discount)} on this order!`}
                </p>
              </div>
              <div className="flex-shrink-0 flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled={!featuredEligible}
                  onClick={() => {
                    if (isFeaturedApplied) {
                      setAppliedCouponId(null)
                      toast.success('Coupon removed')
                    } else {
                      applyCoupon(featuredCoupon)
                    }
                  }}
                  className={cn(
                    'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    isFeaturedApplied
                      ? 'bg-white border border-primary text-primary hover:bg-primary/10'
                      : featuredEligible
                        ? 'bg-primary text-white hover:bg-primary-dark'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed',
                  )}
                >
                  {isFeaturedApplied ? 'Remove' : 'Apply'}
                </button>
                <p className="text-[10px] text-text-light text-right">
                  Valid {featuredCoupon.validFrom} – {featuredCoupon.validTo}
                </p>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-border" />

            <p className="text-xs text-text-secondary">
              {featuredCoupon.description}
            </p>
          </div>
        </div>
      </div>
      {otherOffersCount > 0 && (
        <button
          type="button"
          onClick={() => setShowCouponSheet(true)}
          className="w-full flex items-center justify-between px-4 sm:px-5 py-2.5 border-t border-border/60 text-xs font-semibold text-primary hover:bg-primary/[0.03] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
        >
          <span>View all {availableCoupons.length} offers</span>
          <ChevronRight className="w-4 h-4" aria-hidden />
        </button>
      )}
    </div>
  ) : (
    <div className="bg-white rounded-2xl border border-border/60 p-5 sm:p-6 flex items-start gap-3">
      <span className="flex-shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full bg-gray-100 text-gray-500">
        <TicketPercent className="w-5 h-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="font-display font-bold text-sm text-text-primary">
          No coupons available
        </p>
        <p className="text-xs text-text-light mt-0.5">
          Check back soon — new offers drop regularly.
        </p>
      </div>
    </div>
  )

  const creditToggleDisabled = creditEligibleCoins === 0
  const creditCard = (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5">
        <h3 className="flex items-center gap-2.5 font-display font-bold text-base text-slate-900 mb-3">
          <span className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-blue-700" />
          </span>
          ChallanPay Credit
        </h3>
        <div
          className="flex items-start gap-3 rounded-xl p-3 transition-colors"
          style={{ backgroundColor: '#F7F7F7' }}
        >
          <span
            className="flex-shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full bg-yellow-100"
            aria-hidden
          >
            <Coins className="w-5 h-5 text-yellow-600" strokeWidth={2.25} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-display font-bold text-sm text-text-primary">
                Usable Balance: <span className="tabular-nums">{CREDIT_USABLE_COINS}</span>
              </p>
              {creditEnabled && creditApplied > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 whitespace-nowrap">
                  <BadgeCheck className="w-3 h-3" aria-hidden />
                  Applied
                </span>
              )}
            </div>
            <p className="text-xs text-text-light mt-1">
              Total credits: <span className="font-semibold text-text-primary tabular-nums">{CREDIT_AVAILABLE_COINS}</span>
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={creditEnabled}
            aria-label={creditEnabled ? 'Disable ChallanPay Credit' : 'Apply ChallanPay Credit'}
            disabled={creditToggleDisabled}
            onClick={() => {
              const next = !creditEnabled
              setCreditEnabled(next)
              if (next) {
                toast.success(`${creditApplied || creditEligibleCoins} coins applied 🪙`)
              } else {
                toast.success('Credit removed')
              }
            }}
            className={cn(
              'relative flex-shrink-0 h-6 w-11 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              creditToggleDisabled
                ? 'bg-gray-200 cursor-not-allowed'
                : creditEnabled
                  ? 'bg-emerald-500'
                  : 'bg-gray-300',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-200',
                creditEnabled ? 'translate-x-5' : 'translate-x-0',
              )}
            />
          </button>
        </div>
        <p className="text-[11px] text-text-light/90 leading-relaxed mt-3">
          Credit is capped at 10% of your cart. {CREDIT_EXPIRING_COINS} coins expire on {CREDIT_EXPIRY_LABEL}. Credit is not cash and cannot be withdrawn.{' '}
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-text-secondary hover:text-primary"
          >
            Terms
          </a>
        </p>
      </div>
    </div>
  )

  const handlePayment = () => {
    const txnId = `TXN${Date.now()}`
    recordTransaction(txnId, payNowTotal, effectiveChallanIds.length)
    markSubmitted(effectiveChallanIds)
    navigate('/payment/completed')
  }

  const handleBack = () => navigate(-1)

  return (
    <PageTransition>
      {/* Coupon Bottom Sheet */}
      {showCouponSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
          onClick={() => setShowCouponSheet(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Apply Coupon"
        >
          <div
            className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden animate-slide-down max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab handle (mobile) */}
            <div className="sm:hidden pt-2 pb-1 flex justify-center">
              <span className="block w-10 h-1 rounded-full bg-gray-300" aria-hidden />
            </div>

            <div className="flex items-center justify-between px-5 pt-3 pb-3 sm:pt-6 border-b border-border/60">
              <div>
                <h3 className="font-display text-lg font-bold text-text-primary">
                  Apply Coupon
                </h3>
              </div>
              <button
                onClick={() => setShowCouponSheet(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {roadSafetyEligible && (
                <div
                  className={cn(
                    'relative flex overflow-hidden rounded-xl border transition-colors',
                    roadSafetyActive
                      ? 'border-primary bg-primary/5'
                      : 'border-border/70 bg-white',
                  )}
                >
                  <div aria-hidden className="flex-shrink-0 w-2 bg-primary" />
                  <div className="flex-1 min-w-0 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-display font-bold text-sm text-text-primary tracking-wide">
                            Road Safety coupon
                          </p>
                          {showSubscription && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary whitespace-nowrap uppercase tracking-wider">
                              2 offers
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-emerald-600 mt-0.5">
                          {roadSafetyActive
                            ? `Applied · saved ₹${formatINR(totalReward)}`
                            : showSubscription
                              ? `Save ₹${formatINR(rewardAmount)} + ${LOTS247_SERVICE_NAME} bonus`
                              : `Save ₹${formatINR(rewardAmount)} on this order!`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (roadSafetyActive) {
                            removeRoadSafety()
                          } else {
                            applyRoadSafety()
                            setShowCouponSheet(false)
                          }
                        }}
                        className={cn(
                          'flex-shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                          roadSafetyActive
                            ? 'bg-white border border-primary text-primary hover:bg-primary/10'
                            : 'bg-primary text-white hover:bg-primary-dark',
                        )}
                      >
                        {roadSafetyActive ? 'Remove' : 'Apply'}
                      </button>
                    </div>

                    <div className="my-3 border-t border-dashed border-border" />

                    <ul className="space-y-1.5 text-[12px] text-text-secondary">
                      <li>
                        Reward · <strong className="text-text-primary">−₹{formatINR(rewardAmount)}</strong>
                      </li>
                      {showSubscription && (
                        <li>
                          {LOTS247_SERVICE_NAME} · <span className="line-through text-text-light">₹{formatINR(LOTS247_SERVICE_VALUE)}</span>{' '}
                          <strong className="text-text-primary">₹{formatINR(LOTS247_CUSTOMER_PRICE)}</strong>
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              )}
              {availableCoupons.map((c) => {
                const eligible = couponEligible(c)
                const isApplied = appliedCouponId === c.id
                return (
                  <div
                    key={c.id}
                    className={cn(
                      'relative flex overflow-hidden rounded-xl border transition-colors',
                      isApplied
                        ? 'border-primary bg-primary/5'
                        : eligible
                          ? 'border-border/70 bg-white'
                          : 'border-border/60 bg-gray-50 opacity-70',
                    )}
                  >
                    {/* Left color rail */}
                    <div
                      aria-hidden
                      className={cn(
                        'flex-shrink-0 w-2',
                        eligible ? 'bg-primary' : 'bg-gray-400',
                      )}
                    />

                    {/* Body */}
                    <div className="flex-1 min-w-0 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-display font-bold text-sm text-text-primary tracking-wide">
                              {c.code}
                            </p>
                            {c.tag && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                                {c.tag}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-emerald-600 mt-0.5">
                            {isApplied
                              ? `${c.code} applied · saved ₹${formatINR(couponDiscount)}`
                              : `Save ₹${formatINR(c.discount)} on this order!`}
                          </p>
                        </div>
                        <div className="flex-shrink-0 flex flex-col items-end gap-1">
                          <button
                            type="button"
                            disabled={!eligible}
                            onClick={() => {
                              if (isApplied) {
                                setAppliedCouponId(null)
                                toast.success('Coupon removed')
                              } else {
                                applyCoupon(c)
                                setShowCouponSheet(false)
                              }
                            }}
                            className={cn(
                              'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                              isApplied
                                ? 'bg-white border border-primary text-primary hover:bg-primary/10'
                                : eligible
                                  ? 'bg-primary text-white hover:bg-primary-dark'
                                  : 'bg-gray-200 text-gray-400 cursor-not-allowed',
                            )}
                          >
                            {isApplied ? 'Remove' : 'Apply'}
                          </button>
                          <p className="text-[10px] text-text-light text-right">
                            Valid {c.validFrom} – {c.validTo}
                          </p>
                        </div>
                      </div>

                      <div className="my-3 border-t border-dashed border-border" />

                      <p className="text-xs text-text-secondary">
                        {c.description}
                      </p>
                      {!eligible && (
                        <p className="mt-2 text-[11px] font-medium text-rose-700">
                          {c.disabledReason ??
                            `Min ₹${formatINR(c.minAmount ?? 0)} required`}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="px-5 py-3 border-t border-border/60 safe-bottom">
              <button
                type="button"
                onClick={() => setShowCouponSheet(false)}
                className="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary-dark transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ineligible Challans Info Modal */}
      {showIneligibleInfo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowIneligibleInfo(false)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowIneligibleInfo(false)}
              className="absolute top-2 right-2 z-10 w-11 h-11 rounded-full bg-white/80 flex items-center justify-center text-gray-500 hover:bg-white transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="bg-gradient-to-b from-gray-50 via-gray-50/40 to-white pt-8 pb-4 px-6 text-left">
              <h3 className="font-display text-xl font-bold text-text-primary mb-2">
                {t.payment.ineligibleChallansTitle}
              </h3>
              <p className="text-base leading-relaxed text-text-primary">
                {t.payment.ineligibleChallansDesc}
              </p>
            </div>

            <div className="px-6 pt-4 pb-6">
              <button
                onClick={() => setShowIneligibleInfo(false)}
                className="w-full py-3.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                {t.payment.gotIt}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Express-Ineligible Row Info Modal */}
      {showExpressIneligibleInfo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowExpressIneligibleInfo(false)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowExpressIneligibleInfo(false)}
              className="absolute top-2 right-2 z-10 w-11 h-11 rounded-full bg-white/80 flex items-center justify-center text-gray-500 hover:bg-white transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="bg-gradient-to-b from-gray-50 via-gray-50/40 to-white pt-8 pb-4 px-6 text-left">
              <h3 className="font-display text-xl font-bold text-text-primary mb-2">
                Not eligible for XPress
              </h3>
              <p className="text-base leading-relaxed text-text-primary">
                This challan requires standard court dispute timelines and is ineligible for XPress resolution.
              </p>
            </div>

            <div className="px-6 pt-4 pb-6">
              <button
                onClick={() => setShowExpressIneligibleInfo(false)}
                className="w-full py-3.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                {t.payment.gotIt}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legal Charges Info Modal */}
      {legalChargesInfo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setLegalChargesInfo(null)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setLegalChargesInfo(null)}
              className="absolute top-2 right-2 z-10 w-11 h-11 rounded-full bg-white/80 flex items-center justify-center text-gray-500 hover:bg-white transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="bg-gradient-to-b from-emerald-50 via-emerald-50/40 to-white pt-8 pb-4 px-6 text-left">
              <h3 className="font-display text-xl font-bold text-text-primary mb-2">
                {t.payment.legalCharges}
              </h3>
              <p className="text-base leading-relaxed text-text-primary">
                {legalChargesInfo === 'online' ? t.payment.onlineLegalFeeDesc : t.payment.courtLegalFeeDesc}
              </p>
            </div>

            <div className="px-6 pt-4 pb-6">
              <button
                onClick={() => setLegalChargesInfo(null)}
                className="w-full py-3.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary-dark transition-colors text-sm shadow-sm"
              >
                {t.payment.gotIt}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#F6F8FC] min-h-[calc(100vh-5rem)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-6 overflow-x-hidden">
        {/* Page header */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#D3E4FD] via-[#E2ECFC] to-[#D8E6FB] mb-4 sm:mb-6 sm:min-h-[150px]">
          <img
            src="/images/dash-hero.png"
            alt=""
            className="hidden sm:block absolute right-0 top-0 h-full w-[52%] object-cover [mask-image:linear-gradient(to_right,transparent,black_35%)]"
          />
          <div className="relative flex items-start gap-3 px-4 sm:px-7 py-4 sm:py-8">
            <button
              onClick={handleBack}
              aria-label="Back"
              className="mt-1 w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center bg-white/80 text-slate-700 hover:bg-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-[28px] sm:text-[36px] leading-tight font-bold text-[#0F2A5C]">
                Selected <span className="text-blue-700">Challans</span>
              </h1>
              <p className="mt-1 text-slate-700 text-[15px]">Review your challans and proceed to pay securely</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6">
          {/* Left: Resolution Options (Pledge nested in Regular) + Selected Challans */}
          <div className="min-w-0 space-y-4">
            {/* Ineligible Challans — Express only, shown above Selected Challans */}
            {pageState !== 'loading' && isPremium && (() => {
              const ineligibleCourt = selectedChallans.filter(
                (c) => c.type === 'court' && c.expressEligible === false,
              )
              const ineligibleOnline = selectedChallans.filter((c) => c.type === 'online')
              const totalIneligible = ineligibleCourt.length + ineligibleOnline.length
              if (totalIneligible === 0) return null
              const INITIAL_VISIBLE = 3
              const isCollapsed = !showAllIneligible && totalIneligible > INITIAL_VISIBLE
              const courtVisible = isCollapsed
                ? ineligibleCourt.slice(0, INITIAL_VISIBLE)
                : ineligibleCourt
              const onlineBudget = isCollapsed
                ? Math.max(0, INITIAL_VISIBLE - courtVisible.length)
                : ineligibleOnline.length
              const onlineVisible = ineligibleOnline.slice(0, onlineBudget)
              const hiddenCount = totalIneligible - (courtVisible.length + onlineVisible.length)
              const renderIneligibleRow = (c: typeof selectedChallans[number], idx: number) => (
                <li key={c.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-text-light/70 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span className="font-mono text-xs text-text-light">
                          #{c.challanNumber}
                        </span>
                      </div>
                    </div>
                    <span className="font-display text-xs whitespace-nowrap text-text-light flex-shrink-0">
                      ₹{formatINR(c.amount)}
                    </span>
                  </div>
                </li>
              )
              return (
                <div className="bg-gray-50/70 rounded-xl border border-border/50 p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <h3 className="font-display font-bold text-base text-text-primary">
                      {t.payment.ineligibleChallansTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowIneligibleInfo(true)}
                      aria-label={t.payment.ineligibleChallansTitle}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-text-light hover:text-text-primary hover:bg-gray-200/60 transition-colors"
                    >
                      <Info className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                  <div className="space-y-4">
                    {courtVisible.length > 0 && (
                      <section>
                        <div className="flex items-baseline gap-2 mb-1.5">
                          <h4 className="font-display font-semibold text-xs text-rose-800/60 uppercase tracking-wide">
                            {t.payment.courtChallans}
                          </h4>
                          <span className="font-display font-semibold text-xs text-rose-800/50 tabular-nums">
                            {ineligibleCourt.length}
                          </span>
                        </div>
                        <ul className="divide-y divide-border/40">
                          {courtVisible.map((c, idx) => renderIneligibleRow(c, idx))}
                        </ul>
                      </section>
                    )}
                    {onlineVisible.length > 0 && (
                      <section>
                        <div className="flex items-baseline gap-2 mb-1.5">
                          <h4 className="font-display font-semibold text-xs text-emerald-700/60 uppercase tracking-wide">
                            {t.payment.onlineChallans}
                          </h4>
                          <span className="font-display font-semibold text-xs text-emerald-700/50 tabular-nums">
                            {ineligibleOnline.length}
                          </span>
                        </div>
                        <ul className="divide-y divide-border/40">
                          {onlineVisible.map((c, idx) => renderIneligibleRow(c, idx))}
                        </ul>
                      </section>
                    )}
                  </div>
                  {totalIneligible > INITIAL_VISIBLE && (
                    <button
                      type="button"
                      onClick={() => setShowAllIneligible((v) => !v)}
                      className="mt-3 w-full flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold text-text-light hover:text-text-primary hover:bg-gray-100/70 transition-colors"
                    >
                      <span>
                        {showAllIneligible
                          ? t.payment.showLess
                          : t.payment.showMoreCount.replace('{n}', String(hiddenCount))}
                      </span>
                      <ChevronDown
                        className={cn(
                          'w-3.5 h-3.5 transition-transform',
                          showAllIneligible && 'rotate-180',
                        )}
                        aria-hidden
                      />
                    </button>
                  )}
                </div>
              )
            })()}

            {/* Selected Challans */}
            {pageState === 'loading' ? (
              <div className="bg-white rounded-xl p-4 sm:p-5 space-y-3">
                <Skeleton className="h-4 w-40" />
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : (
              <div>
                {(() => {
                  const allOnlineList = selectedChallans.filter((c) => c.type === 'online')
                  const allCourtList = selectedChallans.filter((c) => c.type === 'court')
                  const onlineList = isPremium ? [] : allOnlineList
                  const courtList = isPremium
                    ? allCourtList.filter((c) => c.expressEligible !== false)
                    : allCourtList
                  const renderRow = (c: typeof selectedChallans[number], idx: number) => {
                    const premiumOnly = !isPremium && c.amount === 0
                    const isCourt = c.type === 'court'
                    const canExpress = isCourt && c.expressEligible !== false
                    const isExpress = canExpress && !regularIds.has(c.id)
                    const days = isExpress ? '10 Days' : isCourt ? '45 Days' : '15 Days'
                    return (
                      <li key={c.id} className={cn('py-4 flex items-start gap-3 sm:gap-4 min-w-0', premiumOnly && 'opacity-60')}>
                        <span className="w-5 sm:w-6 pt-px text-sm font-semibold text-slate-700 tabular-nums flex-shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm sm:text-[15px] text-slate-900 tracking-wide truncate">{c.challanNumber}</p>
                          <p className={cn('mt-1 text-xs sm:text-sm text-slate-500 line-clamp-2 leading-snug', !c.violation && 'invisible')}>
                            {c.violation || '—'}
                          </p>
                        </div>
                        <div className="flex-shrink-0 flex flex-col items-end gap-1.5">
                          {premiumOnly ? (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                              {t.payment.eligibleForPremium}
                            </span>
                          ) : (
                            <span className="font-display font-bold text-sm sm:text-base text-slate-900 whitespace-nowrap tabular-nums">
                              ₹{formatINR(c.amount)}
                            </span>
                          )}
                          <span className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap',
                            isExpress ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                          )}>
                            {isExpress ? (
                              <img src="/images/resolution-premium.png" alt="" aria-hidden className="w-3.5 h-3.5 object-contain" />
                            ) : (
                              <Clock className="w-3 h-3" aria-hidden />
                            )}
                            {days}
                          </span>
                        </div>
                        {isCourt && (
                          <div className="flex-shrink-0 pt-1">
                            {canExpress ? (
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isExpress}
                                aria-label={`XPress delivery for challan ${c.challanNumber}`}
                                onClick={() => toggleRowExpress(c.id)}
                                className={cn(
                                  'relative block h-6 w-11 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2',
                                  isExpress ? 'bg-emerald-500' : 'bg-slate-200'
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-200',
                                    isExpress ? 'translate-x-5' : 'translate-x-0'
                                  )}
                                />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setShowExpressIneligibleInfo(true)}
                                aria-label="Why is XPress not available?"
                                className="w-11 h-6 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              >
                                <Info className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    )
                  }
                  const ONLINE_INITIAL_VISIBLE = 2
                  const visibleOnline = showOnlineChallans
                    ? onlineList
                    : onlineList.slice(0, ONLINE_INITIAL_VISIBLE)
                  const hiddenOnlineCount = onlineList.length - ONLINE_INITIAL_VISIBLE
                  const onlineTotal = displaySummary.onlineAmount + displaySummary.onlineFee
                  const totalRow = (label: string, amount: number) => (
                    <div className="mx-3 sm:mx-4 mb-3 sm:mb-4 rounded-2xl bg-slate-50 px-4 py-3.5 flex items-baseline justify-between gap-3">
                      <span className="font-display text-sm sm:text-[15px] font-semibold text-slate-900">{label}</span>
                      <span className="font-display text-lg sm:text-xl font-bold text-slate-900 tabular-nums">₹{formatINR(amount)}</span>
                    </div>
                  )
                  const onlineSection = onlineList.length > 0 && (
                    <section key="online" className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-blue-50 to-white">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                            <Car className="w-6 h-6 text-blue-700" />
                          </span>
                          <h4 className="font-display font-bold text-lg sm:text-xl text-blue-800">
                            {t.payment.onlineChallans} ({onlineList.length})
                          </h4>
                        </div>
                        {hiddenOnlineCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowOnlineChallans((v) => !v)}
                            aria-expanded={showOnlineChallans}
                            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                          >
                            {showOnlineChallans ? 'Show less' : `Show ${hiddenOnlineCount} more`}
                            <ChevronDown className={cn('w-4 h-4 transition-transform', showOnlineChallans && 'rotate-180')} aria-hidden />
                          </button>
                        )}
                      </div>
                      <ul className="px-4 sm:px-6 divide-y divide-slate-100">
                        {visibleOnline.map((c, idx) => renderRow(c, idx))}
                      </ul>
                      {totalRow('Total Payable Online Challans', onlineTotal)}
                    </section>
                  )
                  const expressEligibleCount = courtList.filter((c) => c.expressEligible !== false).length
                  const expressEligibleIds = courtList
                    .filter((c) => c.expressEligible !== false)
                    .map((c) => c.id)
                  const allExpressOn =
                    expressEligibleIds.length > 0 &&
                    expressEligibleIds.every((id) => !regularIds.has(id))
                  const toggleAllExpress = () =>
                    setRegularIds((prev) => {
                      const next = new Set(prev)
                      if (allExpressOn) {
                        expressEligibleIds.forEach((id) => next.add(id))
                      } else {
                        expressEligibleIds.forEach((id) => next.delete(id))
                      }
                      return next
                    })
                  const courtSection = courtList.length > 0 && (
                    <section key="court" className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-orange-50 via-orange-50/60 to-white">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                            <Landmark className="w-6 h-6 text-orange-600" />
                          </span>
                          <h4 className="font-display font-bold text-lg sm:text-xl text-[#7A2E0E]">
                            {t.payment.courtChallans} ({courtList.length})
                          </h4>
                        </div>
                        {expressEligibleCount > 0 && (
                          <button
                            type="button"
                            onClick={toggleAllExpress}
                            role="switch"
                            aria-checked={allExpressOn}
                            aria-label={allExpressOn ? 'Switch all to Regular' : 'Switch all to XPress'}
                            className="inline-flex items-center gap-2.5 rounded-full pl-3.5 pr-1.5 py-1.5 bg-amber-100/80 text-amber-800 text-xs sm:text-sm font-semibold whitespace-nowrap hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 transition-colors"
                          >
                            {allExpressOn ? 'Switch all to Regular' : 'Switch all to XPress'}
                            <span
                              aria-hidden
                              className={cn(
                                'relative flex-shrink-0 h-6 w-11 rounded-full transition-colors duration-200',
                                allExpressOn ? 'bg-emerald-500' : 'bg-white'
                              )}
                            >
                              <span
                                className={cn(
                                  'absolute top-0.5 left-0.5 h-5 w-5 rounded-full shadow-md transition-transform duration-200',
                                  allExpressOn ? 'translate-x-5 bg-white' : 'translate-x-0 bg-slate-200'
                                )}
                              />
                            </span>
                          </button>
                        )}
                      </div>
                      <ul className="px-4 sm:px-6 divide-y divide-slate-100">
                        {courtList.map((c, idx) => renderRow(c, idx))}
                      </ul>
                      {totalRow(
                        'Total Payable Court Challans',
                        displaySummary.courtAmount + displaySummary.regularFee + displaySummary.expressFee
                      )}
                    </section>
                  )
                  return (
                    <div className="space-y-6">
                      {courtSection}
                      {onlineSection}
                    </div>
                  )
                })()}
              </div>
            )}

          </div>

          {/* Right: Payment Summary (desktop only) */}
          <div className="hidden lg:block lg:sticky lg:top-24 lg:self-start min-w-0 space-y-4">
            {pageState !== 'loading' && roadSafetyCard}
            {pageState !== 'loading' && !roadSafetyActive && couponCard}
            {pageState !== 'loading' && SHOW_CREDIT_CARD && creditCard}
            {pageState === 'loading' ? (
              <div className="bg-white rounded-2xl p-6 space-y-4">
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-9 w-full rounded-lg" />
                <hr className="border-border" />
                <div className="space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex justify-between">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  ))}
                </div>
                <hr className="border-border" />
                <div className="flex justify-between items-baseline">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-6 w-24" />
                </div>
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
              <h3 className="flex items-center gap-2.5 font-display font-bold text-lg text-slate-900 mb-4">
                <span className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-700" />
                </span>
                Settlement Summary
                <span className="ml-auto text-xs font-medium text-slate-500">
                  {selectedCount} {selectedCount === 1 ? 'challan' : 'challans'}
                </span>
              </h3>

              <div className="rounded-xl border border-border p-4 space-y-3.5">
                <h4 className="font-display font-semibold text-sm text-text-primary">Regular</h4>
                <RegularSummary
                  summary={displaySummary}
                  t={t}
                  onOnlineFeeInfo={() => setLegalChargesInfo('online')}
                  onCourtFeeInfo={() => setLegalChargesInfo('court')}
                />
                {regularBlockTotal(displaySummary) > 0 && (
                  <>
                    <hr className="border-border" />
                    <div className="flex justify-between items-baseline">
                      <span className="font-display text-[13px] font-bold text-text-primary">Subtotal</span>
                      <span className="font-display text-sm font-bold text-text-primary">
                        ₹{formatINR(regularBlockTotal(displaySummary))}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {displaySummary.expressCount > 0 && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display font-semibold text-sm text-amber-900">XPress</h4>
                    <ResolutionBadge />
                  </div>
                  <ExpressSummary summary={displaySummary} />
                </div>
              )}

              {roadSafetyActive && (
                <div className="mt-3">
                  <RoadSafetyBreakup
                    rewardAmount={rewardAmount}
                    serviceOffer={serviceOffer}
                    serviceName={LOTS247_SERVICE_NAME}
                  />
                </div>
              )}

              {couponDiscount > 0 && (
                <div className="mt-3 flex justify-between items-baseline rounded-lg bg-emerald-50 px-4 py-2.5">
                  <span className="font-display text-sm font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                    <TicketPercent className="w-4 h-4" aria-hidden />
                    Coupon ({appliedCoupon!.code})
                  </span>
                  <span className="font-display text-sm font-semibold text-emerald-700 tabular-nums">
                    -₹{formatINR(couponDiscount)}
                  </span>
                </div>
              )}

              {creditApplied > 0 && (
                <div className="mt-3 flex justify-between items-baseline rounded-lg bg-amber-50 px-4 py-2.5">
                  <span className="font-display text-sm font-semibold text-amber-800 inline-flex items-center gap-1.5">
                    <Coins className="w-4 h-4" aria-hidden />
                    Credit applied ({creditApplied} coins)
                  </span>
                  <span className="font-display text-sm font-semibold text-amber-800 tabular-nums">
                    -₹{formatINR(creditApplied)}
                  </span>
                </div>
              )}

              <hr className="border-border my-3.5" />
              <div className="flex justify-between items-baseline">
                <span className="font-display text-[15px] font-bold text-text-primary">
                  {isPremium ? t.payment.totalAmount : t.payment.grandTotal}
                </span>
                <span className="font-display text-lg font-bold text-text-primary">
                  ₹{formatINR(payNowTotal)}
                </span>
              </div>
              <button
                onClick={handlePayment}
                className="w-full mt-4 inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#0D2C6B] text-white font-semibold text-[15px] hover:bg-[#0A2356] transition-colors"
              >
                {t.payment.proceedToPay}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            )}
          </div>
        </div>

        {/* Mobile: Sticky bottom payment bar */}
        {pageState === 'loading' ? (
          <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden bg-white rounded-2xl border border-slate-200 shadow-lg px-5 py-4 safe-bottom">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1 min-w-0">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-5 w-28" />
              </div>
              <Skeleton className="h-12 w-36 rounded-xl" />
            </div>
          </div>
        ) : (
        <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden bg-white rounded-2xl border border-slate-200 shadow-lg px-5 py-4 safe-bottom">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-text-light">{isPremium ? t.payment.totalAmount : t.payment.grandTotal}</p>
              <p className="font-display text-lg font-bold text-text-primary">
                ₹{formatINR(payNowTotal)}
              </p>
              {roadSafetyActive && (
                <p className="text-[10px] text-success font-medium">
                  You saved ₹{formatINR(totalReward)}
                </p>
              )}
            </div>
            <button
              onClick={handlePayment}
              className="flex-shrink-0 inline-flex items-center gap-2 px-7 sm:px-9 py-3.5 rounded-full bg-[#0D2C6B] text-white font-semibold hover:bg-[#0A2356] transition-colors"
            >
              {t.payment.proceedToPay}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        )}

        {/* Mobile: Expandable summary drawer */}
        {pageState === 'loading' ? (
          <div className="lg:hidden mt-4 mb-32 bg-white rounded-xl p-4 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <hr className="border-border" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
            <hr className="border-border" />
            <div className="flex justify-between items-baseline">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-6 w-24" />
            </div>
          </div>
        ) : (
        <>
        {roadSafetyCard && <div className="lg:hidden mt-4">{roadSafetyCard}</div>}
        {!roadSafetyActive && <div className="lg:hidden mt-4">{couponCard}</div>}
        {SHOW_CREDIT_CARD && <div className="lg:hidden mt-4">{creditCard}</div>}
        <details open className="lg:hidden mt-4 mb-32 bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <summary className="flex items-center justify-between p-4 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
            <span className="font-display font-semibold text-sm text-text-primary">{t.payment.paymentSummary}</span>
            <ChevronDown className="w-5 h-5 text-text-light transition-transform [[open]>&]:rotate-180" />
          </summary>
          <div className="px-4 pb-4 space-y-3">
            <hr className="border-border" />

            <div className="rounded-xl border border-border p-4 space-y-3.5">
              <h4 className="font-display font-semibold text-sm text-text-primary">Regular</h4>
              <RegularSummary
                summary={displaySummary}
                t={t}
                onOnlineFeeInfo={() => setLegalChargesInfo('online')}
                onCourtFeeInfo={() => setLegalChargesInfo('court')}
              />
              {regularBlockTotal(displaySummary) > 0 && (
                <>
                  <hr className="border-border" />
                  <div className="flex justify-between items-baseline">
                    <span className="font-display text-[13px] font-bold text-text-primary">Total Amount</span>
                    <span className="font-display text-sm font-bold text-text-primary">
                      ₹{formatINR(regularBlockTotal(displaySummary))}
                    </span>
                  </div>
                </>
              )}
            </div>

            {displaySummary.expressCount > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-amber-900">XPress</h4>
                  <ResolutionBadge />
                </div>
                <ExpressSummary summary={displaySummary} />
              </div>
            )}

            {roadSafetyActive && (
              <RoadSafetyBreakup
                rewardAmount={rewardAmount}
                serviceOffer={serviceOffer}
                serviceName={LOTS247_SERVICE_NAME}
              />
            )}

            {couponDiscount > 0 && (
              <div className="flex justify-between items-baseline rounded-lg bg-emerald-50 px-4 py-2.5">
                <span className="font-display text-sm font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                  <TicketPercent className="w-4 h-4" aria-hidden />
                  Coupon ({appliedCoupon!.code})
                </span>
                <span className="font-display text-sm font-semibold text-emerald-700 tabular-nums">
                  -₹{formatINR(couponDiscount)}
                </span>
              </div>
            )}

            {creditApplied > 0 && (
              <div className="flex justify-between items-baseline rounded-lg bg-amber-50 px-4 py-2.5">
                <span className="font-display text-sm font-semibold text-amber-800 inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4" aria-hidden />
                  Credit applied ({creditApplied} coins)
                </span>
                <span className="font-display text-sm font-semibold text-amber-800 tabular-nums">
                  -₹{formatINR(creditApplied)}
                </span>
              </div>
            )}

            <hr className="border-border" />
            <div className="flex justify-between items-baseline">
              <span className="font-display text-sm font-bold text-text-primary">
                {isPremium ? t.payment.totalAmount : t.payment.grandTotal}
              </span>
              <span className="font-display text-base font-bold text-text-primary">
                ₹{formatINR(payNowTotal)}
              </span>
            </div>
          </div>
        </details>
        </>
        )}
      </div>
      </div>
    </PageTransition>
  )
}

type SummaryBreakdownProps = {
  summary: {
    onlineCount: number
    onlineAmount: number
    onlineFee: number
    regularCourtCount: number
    regularCourtAmount: number
    regularFee: number
    expressCount: number
    expressCourtAmount: number
    expressFee: number
  }
  t: ReturnType<typeof useTranslation>['t']
  onOnlineFeeInfo: () => void
  onCourtFeeInfo: () => void
}

function RegularSummary({ summary, t, onOnlineFeeInfo, onCourtFeeInfo }: SummaryBreakdownProps) {
  return (
    <div className="space-y-3.5">
      {summary.onlineCount > 0 && (
        <div className="space-y-0.5">
          <div className="flex justify-between text-[13px]">
            <span className="font-display font-semibold text-text-primary">
              {`Online Challans (${summary.onlineCount})`}
            </span>
            <span className="font-display font-semibold text-text-primary">
              ₹{formatINR(summary.onlineAmount)}
            </span>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-text-light inline-flex items-center gap-1">
              {t.payment.convenienceFee}
              <span className="text-text-light/70">
                {`(${summary.onlineCount} x ${ONLINE_CONVENIENCE_FEE})`}
              </span>
              <button
                type="button"
                onClick={onOnlineFeeInfo}
                aria-label={t.payment.onlineLegalFeeTitle}
                className="inline-flex items-center justify-center w-9 h-9 -m-2.5 rounded-full text-text-light/80 hover:text-primary transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </span>
            <span className="font-medium text-text-light">₹{formatINR(summary.onlineFee)}</span>
          </div>
        </div>
      )}

      {summary.regularCourtCount > 0 && (
        <div className="space-y-0.5">
          <div className="flex justify-between text-[13px]">
            <span className="font-display font-semibold text-text-primary">
              {`Court Challans (${summary.regularCourtCount})`}
            </span>
            <span className="font-display font-semibold text-text-primary">
              ₹{formatINR(summary.regularCourtAmount)}
            </span>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-text-light inline-flex items-center gap-1">
              {t.payment.convenienceFee}
              <span className="text-text-light/70">
                {`(${summary.regularCourtCount} x ${COURT_CONVENIENCE_FEE})`}
              </span>
              <button
                type="button"
                onClick={onCourtFeeInfo}
                aria-label={t.payment.courtLegalFeeTitle}
                className="inline-flex items-center justify-center w-9 h-9 -m-2.5 rounded-full text-text-light/80 hover:text-primary transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </span>
            <span className="font-medium text-text-light">₹{formatINR(summary.regularFee)}</span>
          </div>
        </div>
      )}

    </div>
  )
}

function regularBlockTotal(summary: SummaryBreakdownProps['summary']) {
  return summary.onlineAmount + summary.onlineFee + summary.regularCourtAmount + summary.regularFee
}

function RoadSafetyBreakup({
  rewardAmount,
  serviceOffer,
  serviceName,
}: {
  rewardAmount: number
  serviceOffer: number
  serviceName: string
}) {
  return (
    <div className="rounded-xl bg-emerald-50 p-4 space-y-2">
      <div className="flex justify-between text-sm">
        <span className="font-display font-semibold text-emerald-700 inline-flex items-center gap-1.5">
          <Gift className="w-4 h-4" aria-hidden />
          Reward
        </span>
        <span className="font-display font-semibold text-emerald-700 tabular-nums">
          −₹{formatINR(rewardAmount)}
        </span>
      </div>
      {serviceOffer > 0 && (
        <div className="flex justify-between text-sm">
          <span className="font-display font-semibold text-emerald-700 inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" aria-hidden />
            {serviceName}
          </span>
          <span className="font-display font-semibold text-emerald-700 tabular-nums">
            −₹{formatINR(serviceOffer)}
          </span>
        </div>
      )}
    </div>
  )
}

function ExpressSummary({ summary }: { summary: SummaryBreakdownProps['summary'] }) {
  if (summary.expressCount === 0) return null
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[13px]">
        <span className="font-display font-semibold text-amber-800">
          {`XPress Challans (${summary.expressCount})`}
        </span>
        <span className="font-display font-semibold text-amber-800">
          ₹{formatINR(summary.expressCourtAmount)}
        </span>
      </div>
      <div className="flex justify-between text-[13px]">
        <span className="text-amber-800/80 inline-flex items-center gap-1">
          XPress fee
          <span className="text-amber-800/60">
            {`(${summary.expressCount} x ${EXPRESS_CONVENIENCE_FEE})`}
          </span>
        </span>
        <span className="font-medium text-amber-800">₹{formatINR(summary.expressFee)}</span>
      </div>
    </div>
  )
}

function ResolutionBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-black whitespace-nowrap">
      <img
        src="/images/resolution-premium.png"
        alt=""
        aria-hidden
        className="w-5 h-5 object-contain"
      />
      Resolution in 10 Days
    </span>
  )
}
