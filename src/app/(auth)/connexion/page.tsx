"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import { Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight, Sun, Moon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { authService } from "@/lib/services/authService"
import { FcGoogle } from "react-icons/fc"
import { translateApiError } from "@/lib/errorTranslations"
import NextImage from "next/image"
import { FloatingPaths } from "@/components/ui/floating-paths"
import { motion, AnimatePresence } from "framer-motion"

export default function LoginPage() {
  const { lang } = useLang()
  const { theme, setTheme } = useTheme()
  const [clientMounted, setClientMounted] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showSuccessMessage, setShowSuccessMessage] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(true) // Always true, no terms required
  const router = useRouter()
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  // Testimonials carousel
  const [testimonialIndex, setTestimonialIndex] = useState(0)
  const [slideDirection, setSlideDirection] = useState<'up' | 'down' | 'left' | 'right'>('up')
  const loginTestimonials = [
    { text: { fr: "Cette plateforme m'a permis de réussir mon TEF Canada du premier coup. Les simulations sont incroyablement réalistes.", en: "This platform helped me pass my TEF Canada on the first try. The simulations are incredibly realistic." }, author: "Amina K.", score: { fr: "Score TEF B2", en: "TEF Score B2" } },
    { text: { fr: "Grâce à AURA.CA, j'ai amélioré mon score TCF de 200 points en seulement 2 mois. L'IA s'adapte parfaitement à mon niveau.", en: "Thanks to AURA.CA, I improved my TCF score by 200 points in just 2 months. The AI adapts perfectly to my level." }, author: "Mohamed R.", score: { fr: "Score TCF C1", en: "TCF Score C1" } },
    { text: { fr: "Les exercices de compréhension orale sont exceptionnels. J'ai l'impression de parler avec un vrai examinateur.", en: "The listening exercises are exceptional. It feels like speaking with a real examiner." }, author: "Fatou D.", score: { fr: "Score TEF B2", en: "TEF Score B2" } },
    { text: { fr: "J'utilise AURA.CA chaque jour pour préparer mon immigration au Canada. Le meilleur investissement que j'ai fait.", en: "I use AURA.CA every day to prepare for my immigration to Canada. The best investment I've made." }, author: "Jean-Pierre L.", score: { fr: "Score TCF B2", en: "TCF Score B2" } },
    { text: { fr: "La simulation vocale est bluffante. Mon accent s'est nettement amélioré et je me sens confiant pour l'examen.", en: "The voice simulation is stunning. My accent has improved significantly and I feel confident for the exam." }, author: "Sophia M.", score: { fr: "Score TEF C1", en: "TEF Score C1" } },
  ]

  useEffect(() => {
    const directions: ('up' | 'down' | 'left' | 'right')[] = ['up', 'down', 'left', 'right']
    const interval = setInterval(() => {
      setSlideDirection(directions[Math.floor(Math.random() * directions.length)])
      setTestimonialIndex((prev) => (prev + 1) % loginTestimonials.length)
    }, 7000)
    return () => clearInterval(interval)
  }, [])

  // Use AuthContext properly
  const { user, loading: authLoading, isAuthenticated, login: authLogin, signInWithGoogle } = useAuth()

  // Helper function to get redirect path based on user role
  const getRedirectPathForRole = (userRole: string) => {
    // Student app only handles students
    if (['USER', 'STUDENT'].includes(userRole)) {
      return '/home'
    }
    return '/connexion'
  }

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  // Set client mounted state and hasAccount cookie when user visits login page
  useEffect(() => {
    // 1. Instant check: If authenticated student, go home. If admin/manager, show error.
    if (isAuthenticated && user) {
      const userRole = user.role
      if (['USER', 'STUDENT'].includes(userRole)) {
        console.log("Student already authenticated, redirecting to home");
        router.push("/home");
      } else {
        // Admin/Manager trying to access student section - show error, don't redirect
        console.log("Non-student role on student login page:", userRole);
        setError(t("Utilisateur existant", "User exists"));
        // Clear auth to prevent confusion - force them to login on correct section
        authService.logout().catch(() => {});
      }
    }

    setClientMounted(true)
    if (typeof document !== 'undefined') {
      document.cookie = 'hasAccount=1; path=/'; // User is attempting to login (has an account)
    }

    // Force client mounted after a short delay as fallback
    const timer = setTimeout(() => {
      setClientMounted(true)
    }, 100)

    return () => clearTimeout(timer)
  }, [isAuthenticated, user, router])

  // Handle traditional login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    setSuccess("")

    try {
      // Clear any existing session before student login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth')
        localStorage.removeItem('role')
        localStorage.removeItem('user_id')
        localStorage.removeItem('user_subscription_tier')
        document.cookie = 'auth=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'user_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'user_subscription_tier=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
      }
      const result = await authLogin(email, password)

      if (result.success) {
        const userData = result.user
        if (userData && userData.role) {
          if (!['USER', 'STUDENT'].includes(userData.role)) {
            console.log('Student login page: Non-student role detected:', userData.role)
            setError(t("Utilisateur existant", "User exists"))
            setIsLoading(false)
            return
          }

          setSuccess(t("Connexion réussie! Redirection...", "Login successful! Redirecting..."))
          setShowSuccessMessage(true)
          console.log(`Student login successful for ${userData.email} with role ${userData.role}`)

          console.log('Redirecting to /home...')
          setTimeout(() => {
            setShowSuccessMessage(false)
            router.push('/home')
          }, 2000)
        } else {
          console.error('Login successful but no user data received')
          setError(t("Erreur de connexion - données utilisateur manquantes", "Login error - missing user data"))
        }
      } else {
        const errorMessage = result.error
          ? translateApiError(result.error, lang === 'fr' ? 'fr' : 'en', 'student')
          : t("Erreur de connexion", "Login error")
        setError(errorMessage)
        setIsLoading(false)
      }
    } catch (err: any) {
      let errorMessage = t("Erreur de connexion", "Login error")

      if (err.code === 'NETWORK_ERROR' || err.message?.includes('Network Error')) {
        errorMessage = t("Erreur de réseau. Vérifiez votre connexion internet et réessayez.", "Network error. Check your internet connection and try again.")
      } else if (err.message?.includes('fetch')) {
        errorMessage = t("Impossible de se connecter au serveur. Veuillez réessayer.", "Unable to connect to server. Please try again.")
      } else if (err.message) {
        errorMessage = translateApiError(err.message, lang === 'fr' ? 'fr' : 'en', 'student')
      }

      setError(errorMessage)
      setIsLoading(false)
    }
  }

  // Handle Google login
  const handleGoogleLogin = async () => {
    // 1. Instant check: If authenticated, go home immediately
    if (isAuthenticated && user) {
      console.log("Session active, redirecting home directly");
      router.push("/home");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccess("");

    try {
      // Only clear if no valid session to avoid unnecessary resets
      if (typeof window !== 'undefined' && !isAuthenticated) {
        localStorage.removeItem('auth')
        localStorage.removeItem('role')
        localStorage.removeItem('user_id')
        localStorage.removeItem('user_subscription_tier')
        document.cookie = 'auth=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'user_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
        document.cookie = 'user_subscription_tier=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
      }

      const result = await signInWithGoogle()

      if (result.success) {
        const userData = result.user

        // Check if user is a student before redirecting
        if (userData && userData.role && !['USER', 'STUDENT'].includes(userData.role)) {
          console.log('Student login page: Non-student role detected:', userData.role)
          setError(t("Utilisateur existant", "User exists"))
          setIsLoading(false)
          // Clear auth to prevent confusion
          authService.logout().catch(() => {})
          return
        }

        const successMessage = t("Connexion Google réussie! Redirection...", "Google login successful! Redirecting...")
        setSuccess(successMessage)

        const redirectPath = '/home'

        console.log(`Google login successful for ${userData?.email}, redirecting to ${redirectPath}`)
        router.push(redirectPath)
      } else {
        if ((result as any).cancelled || result.error === 'google_popup_cancelled') {
          setError(t("Le processus de connexion a été interrompu.", "The sign-in process was interrupted."))
          setIsLoading(false)
          return
        }

        let errorMessage = result.error || t("Erreur de connexion Google", "Google login error")

        if (result.error?.includes('user_not_found') || result.error?.includes('account_not_found')) {
          errorMessage = t(
            "Aucun compte trouvé avec cette adresse Google. Veuillez d'abord créer un compte en vous inscrivant, puis vous pourrez vous connecter avec Google.",
            "No account found with this Google address. Please create an account by registering first, then you can sign in with Google."
          )
        } else if (result.error?.includes('google_auth_failed')) {
          errorMessage = t(
            "Échec de l'authentification Google. Assurez-vous d'avoir un compte AURA.CA avant de vous connecter avec Google.",
            "Google authentication failed. Make sure you have an AURA.CA account before signing in with Google."
          )
        } else if (result.error?.includes('google_login_interrupted')) {
          errorMessage = t(
            "Le processus de connexion a été interrompu.",
            "The sign-in process was interrupted."
          )
        } else if (result.error) {
          errorMessage = translateApiError(result.error, lang === 'fr' ? 'fr' : 'en', 'student')
        }

        setError(errorMessage)
        setIsLoading(false)
      }
    } catch (err: any) {
      let errorMessage = t(
        "Problème de connexion Google. Veuillez d'abord créer un compte AURA.CA, puis réessayer la connexion Google.",
        "Google connection problem. Please create an AURA.CA account first, then try Google sign-in again."
      )

      if (err.code === 'NETWORK_ERROR' || err.message?.includes('Network Error')) {
        errorMessage = t("Erreur de réseau lors de la connexion Google. Vérifiez votre connexion internet.", "Network error during Google login. Check your internet connection.")
      } else if (err.message?.includes('fetch')) {
        errorMessage = t("Impossible de se connecter au serveur Google. Veuillez réessayer.", "Unable to connect to Google server. Please try again.")
      }

      setError(errorMessage)
      setIsLoading(false)
    }
  }

  // Show loading while auth is being checked
  if (!clientMounted || authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto" />
          <p className="mt-3 text-slate-500 dark:text-slate-400 text-sm">{t("Chargement...", "Loading...")}</p>
        </div>
      </main>
    )
  }

  return (
    <main className="relative min-h-screen lg:grid lg:grid-cols-2">
      {/* ═══════════════════════════════════════════════════ */}
      {/* LEFT PANEL — Brand & Animation (hidden on mobile) */}
      {/* ═══════════════════════════════════════════════════ */}
      <div className="relative hidden h-full flex-col overflow-hidden border-r border-slate-800 bg-slate-950 lg:flex">
        {/* Brand background image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/images/login.png')",
          }}
        />
        {/* Light overlay for text readability */}
        <div className="absolute inset-0 bg-slate-950/40" />

        {/* Subtle bottom gradient for testimonial readability */}
        <div className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

        {/* Floating animated paths */}
        <div className="absolute inset-0 z-[11]">
          <FloatingPaths position={1} />
          <FloatingPaths position={-1} />
        </div>

        {/* Center — AURA Logo + Description */}
        <div className="z-20 flex flex-1 flex-col items-center justify-center px-12">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight text-white mb-3">
              {t("Révolutionnez l'apprentissage avec l'IA", "Revolutionize Learning with AI")}
            </h2>
            <p className="text-base leading-relaxed text-slate-300 max-w-sm mx-auto">
              {t(
                "Maîtrisez le français avec nos simulations vocales IA et nos tests adaptatifs pour le TCF et le TEF.",
                "Master French with our AI voice simulations and adaptive tests for TCF and TEF exams."
              )}
            </p>
          </motion.div>
        </div>

        {/* Bottom — Scrolling Testimonials */}
        <div className="z-20 p-8 h-24 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.blockquote
              key={testimonialIndex}
              initial={{
                opacity: 0,
                x: slideDirection === 'left' ? 80 : slideDirection === 'right' ? -80 : 0,
                y: slideDirection === 'up' ? 40 : slideDirection === 'down' ? -40 : 0,
              }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{
                opacity: 0,
                x: slideDirection === 'left' ? -80 : slideDirection === 'right' ? 80 : 0,
                y: slideDirection === 'up' ? -40 : slideDirection === 'down' ? 40 : 0,
              }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
              className="space-y-1.5 border-l-2 border-emerald-500/50 pl-4"
            >
              <p className="text-sm text-slate-300 line-clamp-2">
                &ldquo;{t(loginTestimonials[testimonialIndex].text.fr, loginTestimonials[testimonialIndex].text.en)}&rdquo;
              </p>
              <footer className="text-xs font-medium text-emerald-400">
                — {loginTestimonials[testimonialIndex].author}, {t(loginTestimonials[testimonialIndex].score.fr, loginTestimonials[testimonialIndex].score.en)}
              </footer>
            </motion.blockquote>
          </AnimatePresence>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════ */}
      {/* RIGHT PANEL — Login Form */}
      {/* ═══════════════════════════════════════════════════ */}
      <div className="relative flex min-h-screen flex-col justify-center bg-white dark:bg-slate-950 pt-16 pb-8 px-4 sm:px-8 sm:pt-20">
        {/* Subtle radial background */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-40 dark:opacity-20"
          style={{
            background: `radial-gradient(50% 50% at 50% 30%, rgba(16,185,129,0.08) 0%, transparent 100%)`
          }}
        />

        {/* Back to home */}
        <div className="absolute top-6 right-6 z-10 flex items-center gap-2">
          <button
            type="button"
            aria-label="Switch theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-200 text-slate-600 transition-all duration-300 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            onClick={cycleTheme}
          >
            {theme === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button variant="ghost" size="sm" asChild className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
            <Link href="/">
              {t("Accueil", "Home")}
            </Link>
          </Button>
        </div>

        {/* Form container */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto w-full max-w-sm space-y-3 sm:space-y-5"
        >
          {/* Header */}
          <div className="flex flex-col items-center">
            <div className="relative h-[80px] sm:h-[96px] w-full max-w-sm mx-auto overflow-hidden flex items-center justify-center">
              <NextImage
                src="/logo/logo-dark.png"
                alt="AURA.CM Logo"
                width={900}
                height={270}
                className="dark:hidden h-[80px] sm:h-[96px] w-auto max-w-[280px] sm:max-w-[320px]"
                priority
                style={{ filter: 'none', transform: 'scale(2.8)', transformOrigin: '50% center' }}
              />
              <NextImage
                src="/logo/whiteaura.png"
                alt="AURA.CM Logo"
                width={900}
                height={270}
                className="hidden dark:block h-[80px] sm:h-[96px] w-auto max-w-[280px] sm:max-w-[320px]"
                priority
                style={{ filter: 'none' }}
              />
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-center">
              {t("Bon retour", "Welcome back")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t("Connectez-vous à votre compte AURA.CA", "Sign in to your AURA.CA account")}
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <Alert variant="destructive" className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-sm">{error}</AlertDescription>
            </Alert>
          )}

          {/* Success Alert */}
          {success && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              <CheckCircle className="h-4 w-4" />
              <AlertDescription className="text-sm">{success}</AlertDescription>
            </Alert>
          )}

          {/* Google Login */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-8 sm:h-11 text-xs sm:text-sm font-medium border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            onClick={handleGoogleLogin}
            disabled={isLoading}
          >
            <FcGoogle className="w-5 h-5 mr-2.5" />
            {t("Continuer avec Google", "Continue with Google")}
          </Button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{t("ou", "or")}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>

          {/* Login Form */}
          <form className="space-y-2.5 sm:space-y-4" onSubmit={handleLogin}>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="m@exemple.com"
                className="h-8 sm:h-11 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Mot de passe", "Password")}
                </Label>
                <Link
                  href="/mot-de-passe-oublie"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                >
                  {t("Mot de passe oublié ?", "Forgot password?")}
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-8 sm:h-11 pr-11 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-9 sm:h-11 text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md disabled:opacity-50"
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                  {t("Connexion...", "Signing in...")}
                </div>
              ) : (
                <div className="flex items-center">
                  {t("Se connecter", "Sign in")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </div>
              )}
            </Button>
          </form>

          {/* Sign up link */}
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            {t("Vous n'avez pas de compte ?", "Don't have an account?")}{" "}
            <Link
              href="/inscription"
              className="font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors"
            >
              {t("S'inscrire", "Sign up")}
            </Link>
          </p>

          {/* Terms */}
          <p className="text-center text-xs text-slate-400">
            {t("En vous connectant, vous acceptez nos", "By signing in, you agree to our")}{" "}
            <Link href="/conditions" className="underline underline-offset-2 hover:text-slate-600 dark:hover:text-slate-300">
              {t("Conditions", "Terms")}
            </Link>{" "}
            {t("et", "and")}{" "}
            <Link href="/confidentiality" className="underline underline-offset-2 hover:text-slate-600 dark:hover:text-slate-300">
              {t("Confidentialité", "Privacy")}
            </Link>
          </p>
        </motion.div>
      </div>
    </main>
  )
}
