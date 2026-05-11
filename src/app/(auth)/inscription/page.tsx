"use client"

import type React from "react"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight, Sun, Moon } from "lucide-react"
import NextImage from "next/image"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { authService } from "@/lib/services/authService"
import { FcGoogle } from "react-icons/fc"
import { FloatingPaths } from "@/components/ui/floating-paths"
import { motion, AnimatePresence } from "framer-motion"

export default function SignupPage() {
  const { lang } = useLang()
  const { theme, setTheme } = useTheme()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const router = useRouter()
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  // Testimonials carousel
  const [testimonialIndex, setTestimonialIndex] = useState(0)
  const [slideDirection, setSlideDirection] = useState<'up' | 'down' | 'left' | 'right'>('up')
  const signupTestimonials = [
    { text: { fr: "En seulement 3 mois, j'ai amélioré mon niveau de B1 à C1 grâce aux simulations vocales d'AURA.CA.", en: "In just 3 months, I improved from B1 to C1 using AURA.CA's voice simulations." }, author: "Karim M.", score: { fr: "Score TCF C1", en: "TCF Score C1" } },
    { text: { fr: "L'inscription a pris 2 minutes et j'ai immédiatement accédé à des centaines de questions d'entraînement.", en: "Registration took 2 minutes and I immediately accessed hundreds of practice questions." }, author: "Clara B.", score: { fr: "Score TEF B2", en: "TEF Score B2" } },
    { text: { fr: "Le suivi de progression est génial. Je vois exactement où je dois m'améliorer pour atteindre mon objectif.", en: "The progress tracking is amazing. I can see exactly where I need to improve to reach my goal." }, author: "Ibrahim S.", score: { fr: "Score TCF B2", en: "TCF Score B2" } },
    { text: { fr: "J'ai recommandé AURA.CA à tous mes amis qui préparent leur dossier d'immigration. C'est indispensable.", en: "I recommended AURA.CA to all my friends preparing their immigration files. It's essential." }, author: "Nadia T.", score: { fr: "Score TEF C1", en: "TEF Score C1" } },
    { text: { fr: "Les corrections détaillées de l'IA m'ont aidé à comprendre mes erreurs et à progresser rapidement.", en: "The AI's detailed corrections helped me understand my mistakes and improve quickly." }, author: "Patrick O.", score: { fr: "Score TCF B1", en: "TCF Score B1" } },
  ]

  useEffect(() => {
    const directions: ('up' | 'down' | 'left' | 'right')[] = ['up', 'down', 'left', 'right']
    const interval = setInterval(() => {
      setSlideDirection(directions[Math.floor(Math.random() * directions.length)])
      setTestimonialIndex((prev) => (prev + 1) % signupTestimonials.length)
    }, 7000)
    return () => clearInterval(interval)
  }, [])

  // Set hasAccount cookie when user visits registration page
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.cookie = 'hasAccount=1; path=/';
    }
  }, [])

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    country: "",
    acceptTerms: false,
  })

  const {
    user,
    loading: authLoading,
    register,
    signInWithGoogle,
    isAuthenticated,
    isStudent
  } = useAuth()

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  // Password strength validation function (matches backend)
  const validatePasswordStrength = (password: string) => {
    const errors: string[] = []

    if (password.length < 6) {
      errors.push(t("Le mot de passe doit contenir au moins 6 caractères", "Password must be at least 6 characters long"))
    }
    if (!/[a-z]/.test(password)) {
      errors.push(t("Le mot de passe doit contenir au moins une lettre minuscule", "Password must contain at least one lowercase letter"))
    }
    if (!/[A-Z]/.test(password)) {
      errors.push(t("Le mot de passe doit contenir au moins une lettre majuscule", "Password must contain at least one uppercase letter"))
    }
    if (!/\d/.test(password)) {
      errors.push(t("Le mot de passe doit contenir au moins un chiffre", "Password must contain at least one number"))
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push(t("Le mot de passe doit contenir au moins un caractère spécial", "Password must contain at least one special character"))
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  useEffect(() => {
    // 1. Instant check: If authenticated, go home immediately
    if (isAuthenticated && user) {
      console.log("User already authenticated, redirecting to home");
      router.push("/home");
    }
  }, [isAuthenticated, user, router])

  // Handle traditional registration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setIsLoading(true)

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError(t("Veuillez remplir tous les champs obligatoires", "Please fill in all required fields"))
      setIsLoading(false)
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t("Les mots de passe ne correspondent pas", "Passwords do not match"))
      setIsLoading(false)
      return
    }

    const passwordValidation = validatePasswordStrength(formData.password)
    if (!passwordValidation.isValid) {
      setError(passwordValidation.errors.join(", "))
      setIsLoading(false)
      return
    }

    if (!formData.acceptTerms) {
      setError(t("Veuillez accepter les conditions d'utilisation", "Please accept the terms and conditions"))
      setIsLoading(false)
      return
    }

    try {
      const registrationData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email.toLowerCase(),
        password: formData.password,
        phone: formData.phone,
        country: formData.country
      }

      const result = await register(registrationData)

      if (result.success) {
        // BLIND REGISTRATION: We no longer auto-login. 
        // We show a generic success message and clear the form.
        setSuccess(t(
          "Si cet e-mail est valide, un lien de confirmation a été envoyé. Veuillez consulter votre boîte de réception.",
          "If this email is valid, a confirmation link has been sent. Please check your inbox."
        ))

        // Clear sensitive data
        setFormData({
          ...formData,
          password: "",
          confirmPassword: ""
        })

        // Optional: Redirect to login after a delay
        setTimeout(() => {
          router.push('/connexion')
        }, 5000)
      } else {
        setError(result.error || t("Erreur d'inscription", "Registration error"))
      }
    } catch (err: any) {
      setError(err.message || t("Erreur d'inscription", "Registration error"))
    } finally {
      setIsLoading(false)
    }
  }

  // Handle Google signup
  const handleGoogleSignup = async () => {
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
      const result = await signInWithGoogle()

      if (result.success) {
        setSuccess(t("Inscription Google réussie! Redirection...", "Google signup successful! Redirecting..."))
        router.push('/home')
      } else {
        if ((result as any).cancelled || result.error === 'google_popup_cancelled') {
          setError(t("Le processus d'inscription a été interrompu.", "The sign-up process was interrupted."))
          return
        }

        setError(
          result.error === 'google_login_interrupted'
            ? t("Le processus d'inscription a été interrompu.", "The sign-up process was interrupted.")
            : result.error || t("Erreur d'inscription Google", "Google signup error")
        )
      }
    } catch (err: any) {
      setError(err.message || t("Erreur d'inscription Google", "Google signup error"))
    } finally {
      setIsLoading(false)
    }
  }

  if (authLoading) {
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
            backgroundImage: "url('/images/register.png')",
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
              {t("Votre succès commence ici", "Your success starts here")}
            </h2>
            <p className="text-base leading-relaxed text-slate-300 max-w-sm mx-auto">
              {t(
                "Accédez à des simulations TCF/TEF pilotées par l'IA et un suivi intelligent de votre progression.",
                "Access AI-powered TCF/TEF simulations and intelligent progress tracking."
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
                &ldquo;{t(signupTestimonials[testimonialIndex].text.fr, signupTestimonials[testimonialIndex].text.en)}&rdquo;
              </p>
              <footer className="text-xs font-medium text-emerald-400">
                — {signupTestimonials[testimonialIndex].author}, {t(signupTestimonials[testimonialIndex].score.fr, signupTestimonials[testimonialIndex].score.en)}
              </footer>
            </motion.blockquote>
          </AnimatePresence>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════ */}
      {/* RIGHT PANEL — Signup Form */}
      {/* ═══════════════════════════════════════════════════ */}
      <div className="relative flex min-h-screen flex-col justify-center bg-white dark:bg-slate-950 pt-16 pb-10 px-4 sm:px-8 sm:pt-20 overflow-y-auto">
        {/* Subtle radial background */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-40 dark:opacity-20"
          style={{
            background: `radial-gradient(50% 50% at 50% 30%, rgba(59,130,246,0.06) 0%, transparent 100%)`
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

        {/* Form container — scrollable for tall forms */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto w-full max-w-sm space-y-3 sm:space-y-5"
        >
          {/* Header */}
          <div className="flex flex-col items-center mt-4">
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
              {t("Créer un compte", "Create an account")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t("Rejoignez AURA.CA et commencez votre parcours", "Join AURA.CA and start your journey")}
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

          {/* Google Signup */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-8 sm:h-11 text-xs sm:text-sm font-medium border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            onClick={handleGoogleSignup}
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

          {/* Registration Form */}
          <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3.5">
            {/* Name fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              <div className="space-y-1">
                <Label htmlFor="firstName" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Prénom", "First name")}
                </Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  placeholder={t("Votre prénom", "First name")}
                  className="h-8 sm:h-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lastName" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Nom", "Last name")}
                </Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  placeholder={t("Votre nom", "Last name")}
                  className="h-8 sm:h-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1">
              <Label htmlFor="email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="m@exemple.com"
                className="h-8 sm:h-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-1">
              <Label htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("Mot de passe", "Password")}
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value })
                    if (error) setError("")
                  }}
                  className="h-8 sm:h-10 pr-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                  placeholder={t("Mot de passe sécurisé", "Secure password")}
                  required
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

            {/* Confirm Password */}
            <div className="space-y-1">
              <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("Confirmer le mot de passe", "Confirm password")}
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="h-8 sm:h-10 pr-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Phone & Country (optional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              <div className="space-y-1">
                <Label htmlFor="phone" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Téléphone", "Phone")} <span className="text-slate-400 text-xs">({t("optionnel", "optional")})</span>
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder={t("+33 6 12 34 56 78", "+1 234 567 8900")}
                  className="h-8 sm:h-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="country" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("Pays", "Country")} <span className="text-slate-400 text-xs">({t("optionnel", "optional")})</span>
                </Label>
                <Input
                  id="country"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder={t("France", "United States")}
                  className="h-8 sm:h-10 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            {/* Terms Checkbox */}
            <label htmlFor="terms" className="flex items-center gap-2.5 cursor-pointer select-none rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-3.5 py-3 transition-colors hover:border-emerald-300 dark:hover:border-emerald-800 has-[:checked]:border-emerald-500/40 has-[:checked]:bg-emerald-50 dark:has-[:checked]:bg-emerald-950/30">
              <Checkbox
                id="terms"
                checked={formData.acceptTerms}
                onCheckedChange={(checked) => setFormData({ ...formData, acceptTerms: checked as boolean })}
                className="border-slate-300 dark:border-slate-600 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
              />
              <span className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t("J'accepte les", "I agree to the")}{" "}
                <Link href="/cgu" className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline">
                  {t("CGU", "Terms")}
                </Link>{" "}
                {t("et la", "&")}{" "}
                <Link href="/confidentiality" className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline">
                  {t("Confidentialité", "Privacy")}
                </Link>
              </span>
            </label>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={!formData.acceptTerms || isLoading}
              className="w-full h-9 sm:h-11 text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md disabled:opacity-50"
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                  {t("Création...", "Creating...")}
                </div>
              ) : (
                <div className="flex items-center">
                  {t("Créer mon compte", "Create my account")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </div>
              )}
            </Button>
          </form>

          {/* Sign in link */}
          <p className="text-center text-sm text-slate-500 dark:text-slate-400 pt-2">
            {t("Déjà un compte ?", "Already have an account?")}{" "}
            <Link
              href="/connexion"
              className="font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors"
            >
              {t("Se connecter", "Sign in")}
            </Link>
          </p>
        </motion.div>
      </div>
    </main>
  )
}
