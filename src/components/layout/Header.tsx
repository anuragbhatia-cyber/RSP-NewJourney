import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router'
import { Menu, X, User, ChevronDown, Calendar, LogOut, Globe, Wallet, Coins } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUserStore } from '@/stores/userStore'
import { useLanguageStore, type Language } from '@/stores/languageStore'
import { useTranslation } from '@/hooks/useTranslation'

const LANGUAGES = [
  { code: 'en' as const, label: 'English', short: 'EN' },
  { code: 'hi' as const, label: 'हिन्दी', short: 'HI' },
]

// Temporarily hide the Wallet nav entry; flip to true to restore.
const SHOW_WALLET_NAV = false
const WALLET_COIN_BALANCE = 600
// Hide the EN/HI language switcher; flip to true to restore.
const SHOW_LANGUAGE_SWITCH = false

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isLangOpen, setIsLangOpen] = useState(false)
  const { language, setLanguage } = useLanguageStore()
  const { userName, logout, setVehicleNumber } = useUserStore()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()

  const isRSPPage = location.pathname === '/road-smart-partners'

  // The RSP journey has no top-level nav links.
  const NAV_LINKS: Array<{ label: string; href: string; badge?: string }> = []

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en')
  }

  const handleLogout = () => {
    logout()
    setIsProfileOpen(false)
    navigate('/')
  }

  const handleLangChange = (code: Language) => {
    setLanguage(code)
    setIsLangOpen(false)
  }

  return (
    <>
    <header className="sticky top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm shadow-[0_2px_2px_rgba(0,0,0,0.08)]">
      <nav className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 flex items-center justify-between h-20">
        {/* Logo */}
        <Link to={isRSPPage ? '/road-smart-partners' : '/'} className="flex-shrink-0 flex items-center">
          <img
            src={isRSPPage ? '/images/rsp-logo.webp' : '/images/rsp-logo.webp'}
            alt="Road Smart Partner Logo"
            className="h-9 md:h-10 w-auto"
          />
          <span aria-hidden className="mx-3 md:mx-5 h-9 md:h-10 w-px bg-gray-300" />
          <img src="/images/india-accelerator.webp" alt="India Accelerator" className="h-9 md:h-10 w-auto" />
        </Link>

        {/* Desktop Nav Links */}
        <ul className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const isRSPLink = link.href === '/road-smart-partners'
            return (
              <li key={link.href}>
                <Link
                  to={link.href}
                  className="text-base font-medium text-text-primary hover:text-primary transition-colors flex items-center gap-1.5"
                  aria-label={isRSPLink ? link.label : undefined}
                >
                  {isRSPLink ? (
                    <img
                      src="/images/rsp-logo.webp"
                      alt={link.label}
                      className="h-7 w-auto"
                    />
                  ) : (
                    link.label
                  )}
                  {link.badge && (
                    <span className="text-[10px] font-bold bg-gradient-to-br from-emerald-500 to-emerald-600 text-white px-1.5 py-0.5 rounded leading-none">
                      {link.badge}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        {/* Right side: Language + Profile */}
        <div className="hidden md:flex items-center gap-3">
          {/* Language Switcher */}
          {!SHOW_LANGUAGE_SWITCH ? null : isRSPPage ? (
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-2.5 min-h-11 px-1 rounded-full transition-colors"
              aria-label="Toggle language"
              role="switch"
              aria-checked={language === 'hi'}
            >
              <span
                className={cn(
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                  language === 'hi' ? 'bg-primary' : 'bg-gray-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    language === 'hi' ? 'translate-x-[22px]' : 'translate-x-0.5'
                  )}
                />
              </span>
              <span className="text-base font-medium text-text-primary">
                {LANGUAGES.find(l => l.code === language)?.label}
              </span>
            </button>
          ) : (
            <div className="relative">
              <button
                onClick={() => { setIsLangOpen(!isLangOpen); setIsProfileOpen(false) }}
                className="flex items-center gap-1.5 px-4 h-12 rounded-full border border-gray-200 hover:bg-gray-50 transition-colors text-sm font-medium text-text-secondary"
                aria-label="Switch language"
              >
                <Globe className="w-4 h-4" />
                {LANGUAGES.find(l => l.code === language)?.short}
                <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isLangOpen && 'rotate-180')} />
              </button>

              {isLangOpen && (
                <div className="absolute right-0 mt-2 w-36 bg-white rounded-xl shadow-lg border border-border py-1 animate-slide-down">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLangChange(lang.code)}
                      className={cn(
                        'flex items-center justify-between w-full px-4 py-3 min-h-11 text-sm transition-colors',
                        language === lang.code
                          ? 'text-primary font-semibold bg-primary/5'
                          : 'text-text-secondary hover:bg-gray-50'
                      )}
                    >
                      {lang.label}

                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Wallet pill — logged-in only, hidden on RSP page */}
          {!isRSPPage && SHOW_WALLET_NAV && userName && (
            <Link
              to="/wallet"
              aria-label={`Wallet: ${WALLET_COIN_BALANCE} coins`}
              className="flex items-center gap-2 pl-1.5 pr-4 h-12 rounded-full border border-gray-200 bg-white hover:bg-gray-50 hover:shadow-sm transition-all text-sm font-semibold text-text-primary"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-yellow-100">
                <Coins className="w-4 h-4 text-yellow-600" strokeWidth={2.25} />
              </span>
              <span>
                Wallet: <span className="tabular-nums">{WALLET_COIN_BALANCE}</span>
              </span>
            </Link>
          )}

          {/* User Profile — hidden on RSP page */}
          {!isRSPPage && (
          <div className="relative">
          <button
            onClick={() => {
              if (!userName) {
                setIsProfileOpen(false)
                setIsLangOpen(false)
                setVehicleNumber(null)
                navigate('/')
              } else {
                setIsProfileOpen(!isProfileOpen)
              }
            }}
            className="flex items-center gap-2 pl-1.5 pr-4 h-12 rounded-full border border-gray-200 bg-gradient-to-br from-gray-50 to-white hover:from-gray-100 hover:to-gray-50 hover:shadow-sm transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center">
              <User className="w-4 h-4 text-gray-600" />
            </div>
            <span className="text-[15px] font-semibold text-gray-900 max-w-[150px] truncate">
              {userName || t.header.login}
            </span>
            {userName && (
              <ChevronDown className={cn('w-4 h-4 text-gray-500 transition-transform', isProfileOpen && 'rotate-180')} />
            )}
          </button>

          {/* Dropdown — only for logged-in users */}
          {isProfileOpen && userName && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-border py-2 animate-slide-down">
              <Link
                to="/track-status"
                className="flex items-center gap-3 px-4 py-3 min-h-11 text-sm text-text-secondary hover:bg-gray-50 transition-colors"
                onClick={() => setIsProfileOpen(false)}
              >
                <Calendar className="w-4 h-4" />
                {t.header.trackMyChallans}
              </Link>
              <Link
                to="/profile"
                className="flex items-center gap-3 px-4 py-3 min-h-11 text-sm text-text-secondary hover:bg-gray-50 transition-colors"
                onClick={() => setIsProfileOpen(false)}
              >
                <User className="w-4 h-4" />
                {t.header.myProfile}
              </Link>
              {SHOW_WALLET_NAV && (
                <Link
                  to="/wallet"
                  className="flex items-center gap-3 px-4 py-3 min-h-11 text-sm text-text-secondary hover:bg-gray-50 transition-colors"
                  onClick={() => setIsProfileOpen(false)}
                >
                  <Wallet className="w-4 h-4" />
                  {t.header.wallet}
                </Link>
              )}
              <hr className="my-1 border-border" />
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-4 py-3 min-h-11 text-sm text-text-secondary hover:bg-gray-50 transition-colors w-full text-left"
              >
                <LogOut className="w-4 h-4" />
                {t.header.logout}
              </button>
            </div>
          )}
          </div>
          )}
        </div>

        {/* Hamburger Button */}
        <button
          className="md:hidden p-3 min-w-11 min-h-11 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle menu"
          aria-expanded={isMobileMenuOpen}
        >
          {isMobileMenuOpen ? (
            <X className="w-6 h-6 text-text-primary" />
          ) : (
            <Menu className="w-6 h-6 text-text-primary" />
          )}
        </button>
      </nav>

      {/* Trust signal ribbon – hidden for now */}
      {/* <div className="bg-emerald-100 text-center py-1.5 text-xs font-bold tracking-wide text-gray-800">
        📺 As seen on NDTV
      </div> */}
    </header>

    {/* Mobile fullscreen menu - outside header to avoid clipping */}
    {isMobileMenuOpen && (
      <nav className="md:hidden fixed inset-0 bg-white z-[70] overflow-y-auto">
        {/* Menu header mirroring the app header so the logo isn't clipped by the overlay */}
        <div className="flex items-center justify-between h-20 px-6">
          <Link
            to={isRSPPage ? '/road-smart-partners' : '/'}
            className="flex-shrink-0 flex items-center"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <img
              src={isRSPPage ? '/images/rsp-logo.webp' : '/images/rsp-logo.webp'}
              alt="Road Smart Partner Logo"
              className="h-9 w-auto"
            />
            <span aria-hidden className="mx-3 h-9 w-px bg-gray-300" />
            <img src="/images/india-accelerator.webp" alt="India Accelerator" className="h-9 w-auto" />
          </Link>
          <button
            className="p-3 min-w-11 min-h-11 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X className="w-6 h-6 text-text-primary" />
          </button>
        </div>
        <ul className="px-4 py-4 space-y-1">
          {NAV_LINKS.map((link) => {
            const isRSPLink = link.href === '/road-smart-partners'
            return (
              <li key={link.href}>
                <Link
                  to={link.href}
                  className="flex items-center gap-2 px-4 py-3.5 rounded-lg text-lg font-medium text-text-primary hover:bg-gray-50 transition-colors"
                  aria-label={isRSPLink ? link.label : undefined}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {isRSPLink ? (
                    <img
                      src="/images/rsp-logo.webp"
                      alt={link.label}
                      className="h-8 w-auto"
                    />
                  ) : (
                    link.label
                  )}
                  {link.badge && (
                    <span className="text-[11px] font-bold bg-gradient-to-br from-emerald-500 to-emerald-600 text-white px-1.5 py-0.5 rounded">
                      {link.badge}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        {/* Mobile Language Switcher */}
        {SHOW_LANGUAGE_SWITCH && (
        <div className="px-4 pb-2">
          <div className="flex items-center gap-2 px-4 py-3">
            <Globe className="w-5 h-5 text-text-primary" />
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleLangChange(lang.code)}
                className={cn(
                  'px-4 py-2.5 min-h-11 rounded-full text-base font-medium transition-colors',
                  language === lang.code
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 text-text-primary hover:bg-gray-200'
                )}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
        )}

        {/* Mobile User Profile */}
        <div className="px-4 pb-4 pt-2 border-t border-border">
          {userName ? (
            <>
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <span className="text-lg font-medium text-text-primary">{userName}</span>
              </div>
              <Link
                to="/track-status"
                className="flex items-center gap-3 px-4 py-3.5 min-h-11 text-lg font-medium text-text-primary hover:bg-gray-50 rounded-lg transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <Calendar className="w-5 h-5" />
                {t.header.trackMyChallans}
              </Link>
              <Link
                to="/profile"
                className="flex items-center gap-3 px-4 py-3.5 min-h-11 text-lg font-medium text-text-primary hover:bg-gray-50 rounded-lg transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <User className="w-5 h-5" />
                {t.header.myProfile}
              </Link>
              {SHOW_WALLET_NAV && (
                <Link
                  to="/wallet"
                  className="flex items-center gap-3 px-4 py-3.5 min-h-11 text-lg font-medium text-text-primary hover:bg-gray-50 rounded-lg transition-colors"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <Wallet className="w-5 h-5" />
                  {t.header.wallet}
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-4 py-3.5 min-h-11 text-lg font-medium text-text-primary hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
              >
                <LogOut className="w-5 h-5" />
                {t.header.logout}
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setIsMobileMenuOpen(false)
                setVehicleNumber(null)
                navigate('/')
              }}
              className="flex items-center gap-3 px-4 py-3.5 min-h-11 text-lg font-medium text-text-primary hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
            >
              <User className="w-5 h-5" />
              {t.header.login}
            </button>
          )}
        </div>
      </nav>
    )}
    </>
  )
}
