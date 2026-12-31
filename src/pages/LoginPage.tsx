import { isValidElement, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, Bot, IdCard, Phone, PhoneCall, Search, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUserStore } from '@/stores/userStore'
import { useChallanStore } from '@/stores/challanStore'
import { mobileSchema, otpSchema, userNameSchema, vehicleNumberSchema } from '@/lib/validators'

const PARTNER_ID_REGEX = /^[A-Z0-9-]{4,20}$/
const OTP_LENGTH = 4
const RESEND_SECONDS = 60

const HOW_IT_WORKS = [
  { title: 'Scan QR', description: 'Scan unique QR code to get started instantly.' },
  { title: 'Enter Vehicle Details', description: 'Enter vehicle number to see all pending challans in one place.' },
  { title: 'Settle Challans Easily', description: 'Pending challans are paid securely in one seamless flow.' },
]

// Support card that expands into a mobile-number form for a call back request
function CallbackCard() {
  const [open, setOpen] = useState(false)
  const [number, setNumber] = useState('')
  const [error, setError] = useState('')
  const [requested, setRequested] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = mobileSchema.safeParse(number)
    if (!result.success) {
      setError(result.error.issues[0].message)
      return
    }
    setRequested(true)
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-4 text-left"
      >
        <span className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
          <PhoneCall className="w-6 h-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base md:text-lg font-semibold text-text-primary">Request a Call Back</h3>
        </div>
        <ArrowRight className={cn('w-5 h-5 text-slate-400 flex-shrink-0 transition-transform', open && 'rotate-90')} />
      </button>

      {open && (
        requested ? (
          <p role="status" className="mt-4 font-body text-sm font-medium text-emerald-700">
            Thanks! We&apos;ll call you shortly on +91 {number}.
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="mt-4">
            <div className="flex gap-2">
              <div
                className={cn(
                  'flex-1 min-w-0 flex items-center gap-2 bg-[#F7F8FA] border-2 rounded-[14px] px-3 focus-within:border-primary transition-colors',
                  error ? 'border-red-400' : 'border-[#E5E7EB]'
                )}
              >
                <span className="font-body text-sm font-semibold text-text-secondary">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={number}
                  onChange={(e) => { setNumber(e.target.value.replace(/\D/g, '')); setError('') }}
                  placeholder="10-digit mobile number"
                  aria-label="Mobile number for call back"
                  aria-invalid={error ? true : undefined}
                  className="flex-1 min-w-0 bg-transparent py-3 font-body text-sm text-text-primary outline-none placeholder:text-text-light"
                />
              </div>
              <button
                type="submit"
                className="px-4 sm:px-5 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white font-display text-sm font-semibold whitespace-nowrap transition-colors"
              >
                Request Call
              </button>
            </div>
            {error && <p role="alert" className="text-xs text-red-500 mt-2 font-body">{error}</p>}
          </form>
        )
      )}
    </div>
  )
}

type Step = 'partner' | 'details' | 'otp'
const STEPS: Step[] = ['partner', 'details', 'otp']

const STEP_COPY: Record<Step, { title: string; subtitle: string; cta: string }> = {
  partner: { title: 'Check Your Challans', subtitle: 'Enter your Partner ID and the vehicle number', cta: 'Check Challans' },
  details: { title: 'Your Details', subtitle: 'We will send an OTP to this mobile number', cta: 'Send OTP' },
  otp: { title: 'Verify OTP', subtitle: '', cta: 'Verify & Check Challans' },
}

interface FieldProps {
  id: string
  label: string
  icon: ComponentType<{ className?: string }> | ReactNode
  prefix?: ReactNode
  error?: string
  inputProps: React.InputHTMLAttributes<HTMLInputElement>
}

function Field({ id, label, icon, prefix, error, inputProps }: FieldProps) {
  const Icon = isValidElement(icon) ? null : (icon as ComponentType<{ className?: string }>)
  return (
    <div>
      <label htmlFor={id} className="block font-body text-sm font-semibold text-text-primary mb-2">
        {label}
      </label>
      <div
        className={cn(
          'flex items-center bg-[#F7F8FA] border-2 rounded-[14px] overflow-hidden focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(49,171,118,0.12)] transition-all',
          error ? 'border-red-400' : 'border-[#E5E7EB]'
        )}
      >
        <span className="flex items-center justify-center w-14 self-stretch border-r border-[#E5E7EB]">
          {Icon ? <Icon className="w-5 h-5 text-text-light" /> : (icon as ReactNode)}
        </span>
        {prefix && <span className="pl-4 font-body font-medium text-base text-text-secondary">{prefix}</span>}
        <input
          {...inputProps}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            'flex-1 min-w-0 py-4 text-base font-body font-medium text-text-primary placeholder:text-gray-500 placeholder:normal-case outline-none bg-transparent tracking-wider',
            prefix ? 'pl-2 pr-4' : 'px-4'
          )}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-500 mt-1.5 font-body">
          {error}
        </p>
      )}
    </div>
  )
}

type LoginVariant = 'rsp' | 'institute' | 'petrolpump'

const BANNERS: Record<LoginVariant, { src: string; alt: string; position: string }> = {
  rsp: {
    src: '/images/rsp-login-banner.webp',
    alt: 'A ChallanPay QR standee on a shop counter for customers to scan and pay challans',
    position: 'object-center',
  },
  institute: {
    src: '/images/institute-login-banner.webp',
    alt: 'An employee scanning a ChallanPay QR poster in an office to check challans',
    position: 'object-center',
  },
  petrolpump: {
    src: '/images/petrolpump-login-banner.webp',
    alt: 'A petrol pump attendant pointing a customer to a standee at the counter',
    position: 'object-bottom',
  },
}

export function LoginPage({ variant = 'rsp' }: { variant?: LoginVariant }) {
  const banner = BANNERS[variant]
  const { partnerId: savedPartnerId, loginPartner, setUser, setVehicleNumber } = useUserStore()
  const resetForNewCheck = useChallanStore((s) => s.resetForNewCheck)
  const navigate = useNavigate()

  const [step, setStep] = useState<Step>('partner')
  const [partnerId, setPartnerId] = useState(savedPartnerId ?? '')
  const [vehicle, setVehicle] = useState('')
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [shake, setShake] = useState(false)
  const [resendTimer, setResendTimer] = useState(0)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (resendTimer <= 0) return
    const id = window.setTimeout(() => setResendTimer((t) => t - 1), 1000)
    return () => window.clearTimeout(id)
  }, [resendTimer])

  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus()
  }, [step])

  const fail = (next: Record<string, string | undefined>) => {
    setErrors(next)
    setShake(true)
    setTimeout(() => setShake(false), 400)
  }

  const clearError = (key: string) => {
    if (errors[key]) setErrors((p) => ({ ...p, [key]: undefined }))
  }

  const sendOtp = () => {
    setOtpDigits(Array(OTP_LENGTH).fill(''))
    setResendTimer(RESEND_SECONDS)
  }

  const submitPartner = () => {
    const next: Record<string, string> = {}
    const pid = partnerId.trim().toUpperCase()
    if (!pid) next.partnerId = 'Please enter your Partner ID'
    else if (!PARTNER_ID_REGEX.test(pid)) next.partnerId = 'Partner ID should be 4–20 letters or numbers'

    const vn = vehicleNumberSchema.safeParse(vehicle)
    if (!vehicle.trim()) next.vehicle = 'Please enter a vehicle number'
    else if (!vn.success) next.vehicle = vn.error.issues[0]?.message

    if (Object.keys(next).length) return fail(next)
    setErrors({})
    setStep('details')
  }

  const submitDetails = () => {
    const next: Record<string, string> = {}
    const nameResult = userNameSchema.safeParse(name.trim())
    if (!nameResult.success) next.name = nameResult.error.issues[0]?.message
    const mobileResult = mobileSchema.safeParse(mobile)
    if (!mobileResult.success) next.mobile = mobileResult.error.issues[0]?.message

    if (Object.keys(next).length) return fail(next)
    setErrors({})
    sendOtp()
    setStep('otp')
  }

  const submitOtp = (digits = otpDigits) => {
    const result = otpSchema.safeParse(digits.join(''))
    if (!result.success) return fail({ otp: result.error.issues[0]?.message })

    const vn = vehicleNumberSchema.parse(vehicle)
    resetForNewCheck()
    loginPartner(partnerId.trim().toUpperCase())
    setUser(name.trim(), mobile)
    setVehicleNumber(vn)
    navigate(`/loading?vehicle=${encodeURIComponent(vn)}`)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (step === 'partner') submitPartner()
    else if (step === 'details') submitDetails()
    else submitOtp()
  }

  const handleOtpChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '')
    if (value && !digits) return
    const next = [...otpDigits]
    if (digits.length > 1) {
      // Pasted the whole code
      digits.slice(0, OTP_LENGTH).split('').forEach((d, i) => { next[i] = d })
      otpRefs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus()
    } else {
      next[index] = digits
      if (digits && index < OTP_LENGTH - 1) otpRefs.current[index + 1]?.focus()
    }
    setOtpDigits(next)
    clearError('otp')
    if (next.every((d) => d !== '')) submitOtp(next)
  }

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  const goBack = () => {
    setErrors({})
    setStep(STEPS[STEPS.indexOf(step) - 1])
  }

  const stepIndex = STEPS.indexOf(step)
  const copy = STEP_COPY[step]

  return (
    <section className="w-full bg-[#F6F8FC] md:min-h-[calc(100vh-5rem)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-20 xl:px-28 py-6 lg:py-10">
      {/* One card: artwork on the left, the challan check on the right */}
      <div className="max-w-[1120px] mx-auto grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bg-white rounded-[28px] border border-slate-200 shadow-sm overflow-hidden">
      {/* Banner panel — the form sets the card height; the image fills it */}
      <div className="relative bg-black h-56 sm:h-72 md:h-auto">
        <img
          src={banner.src}
          alt={banner.alt}
          className={cn('absolute inset-0 w-full h-full object-cover', banner.position)}
        />
        {variant === 'institute' && (
          /* India Accelerator logo over the dark ceiling; white so it reads on the photo */
          <div className="absolute inset-x-0 top-0 flex items-center px-6 sm:px-10 pt-6 sm:pt-10 pb-12 bg-gradient-to-b from-black/70 to-transparent">
            <img src="/images/india-accelerator.webp" alt="India Accelerator" className="h-10 sm:h-14 w-auto brightness-0 invert" />
          </div>
        )}
        {variant === 'petrolpump' && (
          /* IndianOil logo on a white chip so its navy wordmark reads on the dark canopy */
          <div className="absolute left-6 sm:left-10 top-6 sm:top-10 rounded-xl bg-white p-2 shadow-lg">
            <img src="/images/indianoil-logo.webp" alt="IndianOil" className="h-12 sm:h-16 w-auto" />
          </div>
        )}
      </div>

      {/* Challan check */}
      <div className="flex flex-col justify-center p-6 sm:p-8 lg:px-10 lg:py-8">
      <motion.form
        onSubmit={handleSubmit}
        noValidate
        animate={shake ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full"
      >
        {stepIndex > 0 && (
          <button
            type="button"
            onClick={goBack}
            className="flex items-center gap-1.5 -ml-1 mb-3 min-h-11 px-1 font-body text-sm font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        )}

        <div className="mb-6">
          <div className="min-w-0">
            <h2 className="font-display text-[26px] md:text-[30px] leading-tight font-bold tracking-tight text-[#0F2A5C]">{copy.title}</h2>
            <p className="font-body text-sm md:text-[15px] text-text-secondary mt-1">
              {step === 'otp' ? (
                <>
                  Enter the {OTP_LENGTH}-digit code sent to <span className="font-semibold text-text-primary">+91 {mobile}</span>
                </>
              ) : (
                copy.subtitle
              )}
            </p>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {step === 'partner' && (
              <>
                <Field
                  id="partner-id"
                  label="Partner ID"
                  icon={IdCard}
                  error={errors.partnerId}
                  inputProps={{
                    type: 'text',
                    autoComplete: 'username',
                    value: partnerId,
                    maxLength: 20,
                    placeholder: 'e.g. RSP12345',
                    onChange: (e) => { setPartnerId(e.target.value.toUpperCase()); clearError('partnerId') },
                  }}
                />
                <Field
                  id="vehicle-number"
                  label="Vehicle Number"
                  icon={<img src="/images/flag.png" alt="India" className="w-6 h-auto object-contain" />}
                  error={errors.vehicle}
                  inputProps={{
                    type: 'text',
                    value: vehicle,
                    maxLength: 12,
                    placeholder: 'e.g. DL01AB1234',
                    onChange: (e) => { setVehicle(e.target.value.toUpperCase()); clearError('vehicle') },
                  }}
                />
              </>
            )}

            {step === 'details' && (
              <>
                <Field
                  id="customer-name"
                  label="Full Name"
                  icon={User}
                  error={errors.name}
                  inputProps={{
                    type: 'text',
                    autoComplete: 'name',
                    value: name,
                    maxLength: 50,
                    placeholder: 'e.g. Rahul Sharma',
                    onChange: (e) => { setName(e.target.value); clearError('name') },
                  }}
                />
                <Field
                  id="customer-mobile"
                  label="Mobile Number"
                  icon={Phone}
                  prefix="+91"
                  error={errors.mobile}
                  inputProps={{
                    type: 'tel',
                    inputMode: 'numeric',
                    autoComplete: 'tel-national',
                    value: mobile,
                    maxLength: 10,
                    placeholder: '10-digit mobile number',
                    onChange: (e) => { setMobile(e.target.value.replace(/\D/g, '')); clearError('mobile') },
                  }}
                />
              </>
            )}

            {step === 'otp' && (
              <div>
                <div className="flex justify-center gap-3">
                  {otpDigits.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el }}
                      id={`otp-${i}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete={i === 0 ? 'one-time-code' : 'off'}
                      maxLength={i === 0 ? OTP_LENGTH : 1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      aria-label={`OTP digit ${i + 1}`}
                      aria-invalid={errors.otp ? true : undefined}
                      className={cn(
                        'w-16 h-16 text-center text-xl font-display font-semibold text-text-primary bg-[#F7F8FA] border-2 rounded-[14px] outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(49,171,118,0.12)] transition-all',
                        errors.otp ? 'border-red-400' : 'border-[#E5E7EB]'
                      )}
                    />
                  ))}
                </div>
                {errors.otp && (
                  <p role="alert" className="text-xs text-red-500 mt-2 font-body text-center">
                    {errors.otp}
                  </p>
                )}
                <p className="mt-4 text-center font-body text-sm text-text-secondary">
                  {resendTimer > 0 ? (
                    <>Resend OTP in <span className="tabular-nums font-semibold text-text-primary">{Math.floor(resendTimer / 60)}:{String(resendTimer % 60).padStart(2, '0')}</span></>
                  ) : (
                    <>
                      Didn&apos;t get the code?{' '}
                      <button type="button" onClick={sendOtp} className="font-semibold text-primary hover:text-primary-dark">
                        Resend OTP
                      </button>
                    </>
                  )}
                </p>
              </div>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white font-display font-semibold py-4 px-6 rounded-[14px] transition-colors text-base md:text-lg"
            >
              {step === 'partner' && <Search className="w-5 h-5" />}
              {copy.cta}
              <ArrowRight className="w-5 h-5" />
            </motion.button>

            <p className="font-body text-sm text-text-light text-center">
              By continuing, you agree to our{' '}
              <Link to="/terms" className="font-medium text-blue-600 underline underline-offset-2 hover:text-blue-700">Terms</Link> and{' '}
              <Link to="/privacy-policy" className="font-medium text-blue-600 underline underline-offset-2 hover:text-blue-700">Privacy Policy</Link>.
            </p>
          </motion.div>
        </AnimatePresence>

      </motion.form>

      <div className="mt-6 pt-6 pb-2 border-t border-slate-100">
        <div className="flex items-center justify-center gap-6">
          <span className="font-body text-xs font-semibold uppercase tracking-wider text-slate-500">
            Backed by
          </span>
          <img src="/images/meity-startup-hub-trimmed.png" alt="MeitY Startup Hub" className="h-12 w-auto" />
        </div>
        <div className="mt-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <div className="flex w-max animate-scroll-left hover:[animation-play-state:paused]">
            {[0, 1].map((half) => (
              <div key={half} className="flex shrink-0" aria-hidden={half === 1}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="font-display text-xs font-semibold text-slate-600 whitespace-nowrap px-8">
                    Ministry of Electronics and Information Technology Startup Hub
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
      </div>

      {/* How it works */}
      <div className="max-w-[1120px] mx-auto mt-10 lg:mt-14">
        <h2 className="font-display text-[26px] md:text-[32px] leading-tight font-bold text-center text-[#0F2A5C]">
          How It Works
        </h2>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {HOW_IT_WORKS.map((item, i) => (
            <div key={item.title} className="h-full rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
              <span className="font-display text-sm font-bold rounded-full w-9 h-9 flex items-center justify-center bg-primary text-white mb-4">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="font-display text-base md:text-lg font-semibold text-text-primary mb-1.5">{item.title}</h3>
              <p className="font-body text-sm text-text-secondary leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Support */}
      <div className="max-w-[1120px] mx-auto mt-10 lg:mt-14">
        <h2 className="font-display text-[26px] md:text-[32px] leading-tight font-bold text-center text-[#0F2A5C]">
          Need Help?
        </h2>
        <div className="mt-6 grid sm:grid-cols-2 gap-4">
          <a
            href="https://www.challanpay.in/chat-with-ashna"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-6 hover:border-blue-300 transition-colors"
          >
            <span className="w-12 h-12 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
              <Bot className="w-6 h-6" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base md:text-lg font-semibold text-text-primary">Chat with Ashna</h3>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 flex-shrink-0" />
          </a>
          <CallbackCard />
        </div>
      </div>
      </div>
    </section>
  )
}
