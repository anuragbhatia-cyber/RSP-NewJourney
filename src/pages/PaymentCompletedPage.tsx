import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import confetti from 'canvas-confetti'
import { DotLottieReact } from '@lottiefiles/dotlottie-react'
import { Download, Check, CircleCheck, Clock, FileText, Car, Activity, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { PageTransition } from '@/components/shared/PageTransition'
import { Skeleton } from '@/components/shared/Skeleton'
import { useTranslation } from '@/hooks/useTranslation'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { usePageState } from '@/hooks/usePageState'
import { useChallanStore } from '@/stores/challanStore'
import { useUserStore } from '@/stores/userStore'

const formatINR = (n: number) => n.toLocaleString('en-IN')

const formatDateTime = (d: Date) =>
  d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })

const formatDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

interface TimelineStep {
  id: number
  title: string
  description: string
  date: string
  status: 'completed' | 'pending'
}

export function PaymentCompletedPage() {
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    if (prefersReducedMotion) return
    const timer = setTimeout(() => {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      })
    }, 500)
    return () => clearTimeout(timer)
  }, [prefersReducedMotion])

  const { t } = useTranslation()
  const lastTransactionId = useChallanStore((s) => s.lastTransactionId)
  const lastTransactionAmount = useChallanStore((s) => s.lastTransactionAmount)
  const lastTransactionChallanCount = useChallanStore((s) => s.lastTransactionChallanCount)
  const clearSelection = useChallanStore((s) => s.clearSelection)
  const userMobile = useUserStore((s) => s.userMobile)
  const vehicleNumber = useUserStore((s) => s.vehicleNumber)
  const { state: pageState } = usePageState()

  const subscriberId = useMemo(() => {
    if (userMobile) return `CP-${userMobile.slice(-6).padStart(6, '0')}`
    if (lastTransactionId) return `CP-${lastTransactionId.slice(-6)}`
    return '—'
  }, [userMobile, lastTransactionId])

  useEffect(() => {
    clearSelection()
  }, [clearSelection])

  // Capture the timestamp once at mount so timeline dates remain stable on re-render.
  const paidAtRef = useRef<Date>(new Date())
  const paidAt = paidAtRef.current
  const processingAt = useMemo(() => new Date(paidAt.getTime() + 60_000), [paidAt])
  const estimatedResolution = useMemo(() => new Date(paidAt.getTime() + 3 * 24 * 60 * 60 * 1000), [paidAt])

  const handleDownloadReceipt = () => {
    window.print()
  }

  const amountLabel = lastTransactionAmount !== null ? `₹${formatINR(lastTransactionAmount)}` : '—'

  const TIMELINE: TimelineStep[] = [
    { id: 1, title: t.paymentCompleted.paymentReceived, description: t.paymentCompleted.paymentReceivedDesc.replace('{amount}', amountLabel), date: formatDateTime(paidAt), status: 'completed' },
    { id: 2, title: t.paymentCompleted.processingStarted, description: t.paymentCompleted.processingStartedDesc, date: formatDateTime(processingAt), status: 'completed' },
    { id: 3, title: t.paymentCompleted.underReview, description: t.paymentCompleted.underReviewDesc, date: '', status: 'completed' },
    { id: 4, title: t.paymentCompleted.resolutionComplete, description: `${t.paymentCompleted.resolutionCompleteDesc} ${formatDate(estimatedResolution)}.`, date: '', status: 'pending' },
  ]

  if (pageState === 'loading') {
    return (
      <PageTransition>
        <div className="max-w-lg mx-auto px-4 py-8 space-y-4">
          <div className="bg-white rounded-2xl p-6 md:p-8 space-y-6">
            <Skeleton className="w-32 h-32 mx-auto rounded-full" />
            <div className="space-y-3 text-center">
              <Skeleton className="h-7 w-64 mx-auto" />
              <Skeleton className="h-4 w-72 mx-auto" />
            </div>
            <div className="bg-gray-50 rounded-xl p-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-32" />
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Skeleton className="h-12 flex-1 rounded-xl" />
              <Skeleton className="h-12 flex-1 rounded-xl" />
            </div>
          </div>
          <div className="bg-white rounded-2xl p-6 md:p-8 space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-16 w-full rounded-xl" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <div className="bg-[#F6F8FC] min-h-[calc(100vh-5rem)]">
      <div className="max-w-2xl mx-auto px-4 py-6 sm:py-8 space-y-4">
        {/* Success hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#D3E4FD] via-[#E2ECFC] to-[#D8E6FB]">
          <img
            src="/images/dash-hero.png"
            alt=""
            className="absolute right-0 top-0 h-full w-[45%] sm:w-[50%] object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_35%)]"
          />
          <div className="relative w-[70%] sm:w-[60%] px-4 sm:px-8 py-6 sm:py-8 text-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 mx-auto" aria-hidden="true">
              <DotLottieReact src="/lottie/Check.json" autoplay className="w-full h-full" />
            </div>
            <h1 className="mt-2 font-display text-xl sm:text-[28px] leading-tight font-bold text-[#0F2A5C]">
              {t.paymentCompleted.title}
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-700">
              {t.paymentCompleted.subtitle}{' '}
              {lastTransactionAmount !== null && (
                <strong className="text-emerald-600">{amountLabel}</strong>
              )}{' '}
              {t.paymentCompleted.processedSuccessfully}
            </p>
          </div>
        </div>

        {/* Transaction Details */}
        <DetailCard icon={FileText} title="Transaction Details">
          <DetailRow label={t.paymentCompleted.transactionId} value={<span className="font-mono">{lastTransactionId ?? '—'}</span>} />
          <DetailRow label={t.paymentCompleted.date} value={formatDate(paidAt)} />
          <DetailRow
            label={t.paymentCompleted.statusLabel}
            value={
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                <CircleCheck className="w-5 h-5 fill-emerald-500 text-white" aria-hidden="true" />
                {t.paymentCompleted.confirmed}
              </span>
            }
          />
        </DetailCard>

        {/* Challan Summary */}
        <DetailCard icon={Car} title="Challan Summary">
          <DetailRow label={t.paymentCompleted.subscriberId} value={subscriberId} />
          <DetailRow label={t.paymentCompleted.vehicleNumberLabel} value={vehicleNumber ?? '—'} />
          <DetailRow label={t.paymentCompleted.challansSubmitted} value={lastTransactionChallanCount ?? '—'} />
          <DetailRow label={t.paymentCompleted.totalAmountPaid} value={<span className="font-display text-base font-bold text-slate-900">{amountLabel}</span>} />
        </DetailCard>

        {/* Actions */}
        <div className="flex flex-col gap-3">
          <button
            onClick={handleDownloadReceipt}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold hover:from-emerald-600 hover:to-emerald-700 transition-colors shadow-sm"
          >
            <Download className="w-5 h-5" />
            {t.paymentCompleted.downloadReceipt}
          </button>
          <Link
            to="/track-status"
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full border border-slate-200 bg-white text-slate-900 font-semibold hover:bg-slate-50 transition-colors"
          >
            <Activity className="w-5 h-5" />
            {t.paymentCompleted.trackChallanStatus}
          </Link>
        </div>

        {/* Resolution Progress */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
              <Clock className="w-6 h-6 sm:w-7 sm:h-7" />
            </span>
            <div className="min-w-0 pt-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F2A5C]">{t.paymentCompleted.resolutionProgress}</h2>
              <p className="text-sm text-slate-600 mt-0.5">{t.paymentCompleted.trackStatus}</p>
            </div>
          </div>

          <ol className="mt-5">
            {TIMELINE.map((step, i) => (
              <li key={step.id} className="relative flex gap-4 pl-1 sm:pl-2">
                {i < TIMELINE.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-[19px] sm:left-[23px] top-8 bottom-0 w-0.5',
                      TIMELINE[i + 1].status === 'completed' ? 'bg-emerald-500' : 'bg-slate-200'
                    )}
                  />
                )}
                <span
                  className={cn(
                    'relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0',
                    step.status === 'completed' ? 'bg-emerald-500 text-white' : 'bg-white border-2 border-slate-400'
                  )}
                >
                  {step.status === 'completed' && <Check className="w-4 h-4" strokeWidth={3} />}
                </span>
                <div className={cn('flex-1 min-w-0', i < TIMELINE.length - 1 && 'pb-6')}>
                  <p className="font-display font-semibold text-[15px] text-[#0F2A5C]">{step.title}</p>
                  <p className="text-sm text-slate-600 mt-0.5">{step.description}</p>
                  {step.date && <p className="text-xs text-slate-400 mt-1">{step.date}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      </div>
    </PageTransition>
  )
}

function DetailCard({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 flex gap-4">
      <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
        <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
      </span>
      <div className="flex-1 min-w-0">
        <h2 className="font-display text-lg font-bold text-[#0F2A5C] pt-2 pb-2">{title}</h2>
        <dl className="divide-y divide-slate-200 border-t border-slate-200">{children}</dl>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <dt className="text-slate-600">{label}</dt>
      <dd className="text-slate-900 text-right break-all">{value}</dd>
    </div>
  )
}
