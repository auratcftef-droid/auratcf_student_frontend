"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useLang } from "@/components/language-provider"
import { AlertCircle, CheckCircle, Mail, Phone, Eye, EyeOff, ArrowLeft, KeyRound, ShieldCheck, Lock } from "lucide-react"
import AuraLogo from "@/components/aura-logo"
import { motion, AnimatePresence } from "framer-motion"
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

type Step = 1 | 2 | 3 | 4
type RecoveryMethod = 'email' | 'phone' | null

export default function ForgotPasswordPage() {
  const { lang } = useLang()
  const router = useRouter()
  const [step, setStep] = useState<Step>(1)
  const [recoveryMethod, setRecoveryMethod] = useState<RecoveryMethod>(null)
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState<string[]>(['', '', '', '', '', ''])
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [tokenId, setTokenId] = useState<string | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)

  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  const stepIcons = [KeyRound, Mail, Lock, ShieldCheck]
  const StepIcon = stepIcons[step - 1]

  const handleCodeChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return

    const newCode = [...code]
    newCode[index] = value
    setCode(newCode)

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    if (newCode.every(digit => digit !== '') && index === 5) {
      handleVerifyCode(newCode.join(''))
    }
  }

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handleCodePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').slice(0, 6)
    if (/^\d+$/.test(pastedData)) {
      const newCode = pastedData.split('').concat(Array(6 - pastedData.length).fill(''))
      setCode(newCode.slice(0, 6))
      const nextEmptyIndex = Math.min(pastedData.length, 5)
      inputRefs.current[nextEmptyIndex]?.focus()
    }
  }

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const handleMethodSelection = async () => {
    if (!recoveryMethod) {
      setError(t("Veuillez sélectionner une méthode de récupération", "Please select a recovery method"))
      return
    }

    if (recoveryMethod === 'email' && !email) {
      setError(t("Veuillez entrer votre adresse email", "Please enter your email address"))
      return
    }

    if (recoveryMethod === 'phone' && !phone) {
      setError(t("Veuillez entrer votre numéro de téléphone", "Please enter your phone number"))
      return
    }

    setIsLoading(true)
    setError("")

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || getSocketUrl()}/api/auth/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          method: recoveryMethod,
          email: recoveryMethod === 'email' ? email : undefined,
          phone: recoveryMethod === 'phone' ? phone : undefined,
          lang: lang
        })
      })

      const data = await response.json()

      if (data.success) {
        setSuccess(t("Code de réinitialisation envoyé avec succès", "Reset code sent successfully"))
        setStep(2)
        setResendCooldown(60)
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError(data.error?.message || t("Erreur lors de l'envoi du code", "Error sending code"))
      }
    } catch (err: any) {
      setError(t("Erreur de connexion. Veuillez réessayer.", "Connection error. Please try again."))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyCode = async (codeValue?: string) => {
    const codeToVerify = codeValue || code.join('')

    if (codeToVerify.length !== 6) {
      setError(t("Veuillez entrer le code complet à 6 chiffres", "Please enter the complete 6-digit code"))
      return
    }

    setIsLoading(true)
    setError("")

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || getSocketUrl()}/api/auth/verify-reset-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: codeToVerify,
          method: recoveryMethod,
          email: recoveryMethod === 'email' ? email : undefined,
          phone: recoveryMethod === 'phone' ? phone : undefined
        })
      })

      const data = await response.json()

      if (data.success && data.data?.tokenId) {
        setTokenId(data.data.tokenId)
        setStep(3)
        setSuccess("")
      } else {
        setError(data.error?.message || t("Code invalide ou expiré", "Invalid or expired code"))
        setCode(['', '', '', '', '', ''])
        inputRefs.current[0]?.focus()
      }
    } catch (err: any) {
      setError(t("Erreur de connexion. Veuillez réessayer.", "Connection error. Please try again."))
    } finally {
      setIsLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newPassword || !confirmPassword) {
      setError(t("Veuillez remplir tous les champs", "Please fill all fields"))
      return
    }

    if (newPassword !== confirmPassword) {
      setError(t("Les mots de passe ne correspondent pas", "Passwords do not match"))
      return
    }

    if (newPassword.length < 8) {
      setError(t("Le mot de passe doit contenir au moins 8 caractères", "Password must be at least 8 characters"))
      return
    }

    if (!tokenId) {
      setError(t("Session expirée. Veuillez recommencer.", "Session expired. Please start over."))
      return
    }

    setIsLoading(true)
    setError("")

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || getSocketUrl()}/api/auth/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokenId,
          newPassword
        })
      })

      const data = await response.json()

      if (data.success) {
        setStep(4)
        setSuccess(t("Mot de passe réinitialisé avec succès", "Password reset successfully"))
      } else {
        setError(data.error?.message || t("Erreur lors de la réinitialisation", "Error resetting password"))
      }
    } catch (err: any) {
      setError(t("Erreur de connexion. Veuillez réessayer.", "Connection error. Please try again."))
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (resendCooldown > 0) return

    setIsLoading(true)
    setError("")

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || getSocketUrl()}/api/auth/resend-reset-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          method: recoveryMethod,
          email: recoveryMethod === 'email' ? email : undefined,
          phone: recoveryMethod === 'phone' ? phone : undefined,
          lang: lang
        })
      })

      const data = await response.json()

      if (data.success) {
        setSuccess(t("Code renvoyé avec succès", "Code resent successfully"))
        setResendCooldown(60)
        setCode(['', '', '', '', '', ''])
        inputRefs.current[0]?.focus()
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError(data.error?.message || t("Erreur lors du renvoi du code", "Error resending code"))
      }
    } catch (err: any) {
      setError(t("Erreur de connexion. Veuillez réessayer.", "Connection error. Please try again."))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center px-4 py-10">
      {/* Subtle background gradient / image */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center bg-no-repeat opacity-20 dark:opacity-10"
        style={{
          backgroundImage: "url('/images/forgotpassword.png')",
        }}
      />

      {/* Logo */}
      <div className="mb-8">
        <Link href="/">
          <AuraLogo className="h-40 w-auto" width={2000} height={600} priority />
        </Link>
      </div>

      {/* Card container */}
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-xl shadow-slate-200/50 dark:shadow-none">

          {/* Step 1: Forgot Password */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center">
                    <KeyRound className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {t("Mot de passe oublié ?", "Forgot password?")}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    {t("Pas de souci, nous vous enverrons les instructions de réinitialisation.", "No worries, we'll send you reset instructions.")}
                  </p>
                </div>
              </div>

              {error && (
                <Alert variant="destructive" className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200">
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{success}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setRecoveryMethod('email')}
                  className={`w-full p-4 rounded-xl border-2 transition-all text-left ${recoveryMethod === 'email'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${recoveryMethod === 'email' ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-slate-100 dark:bg-slate-800'
                      }`}>
                      <Mail className={`h-5 w-5 ${recoveryMethod === 'email' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white text-sm">{t("Email", "Email")}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t("Recevoir le code par email", "Receive code via email")}</div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRecoveryMethod('phone')}
                  className={`w-full p-4 rounded-xl border-2 transition-all text-left ${recoveryMethod === 'phone'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${recoveryMethod === 'phone' ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-slate-100 dark:bg-slate-800'
                      }`}>
                      <Phone className={`h-5 w-5 ${recoveryMethod === 'phone' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white text-sm">{t("Téléphone", "Phone")}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t("Recevoir le code par SMS", "Receive code via SMS")}</div>
                    </div>
                  </div>
                </button>
              </div>

              <AnimatePresence>
                {recoveryMethod && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-1.5 overflow-hidden"
                  >
                    <Label htmlFor={recoveryMethod} className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {recoveryMethod === 'email' ? t("Email", "Email") : t("Numéro de téléphone", "Phone number")}
                    </Label>
                    <Input
                      id={recoveryMethod}
                      type={recoveryMethod === 'email' ? 'email' : 'tel'}
                      value={recoveryMethod === 'email' ? email : phone}
                      onChange={(e) => recoveryMethod === 'email' ? setEmail(e.target.value) : setPhone(e.target.value)}
                      placeholder={recoveryMethod === 'email' ? t("Entrez votre email", "Enter your email") : t("+237 6XX XXX XXX", "+1 234 567 8900")}
                      className="h-11 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-emerald-500 focus:ring-emerald-500/20"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <Button
                onClick={handleMethodSelection}
                disabled={isLoading || !recoveryMethod || (recoveryMethod === 'email' && !email) || (recoveryMethod === 'phone' && !phone)}
                className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                    {t("Envoi...", "Sending...")}
                  </div>
                ) : t("Réinitialiser le mot de passe", "Reset password")}
              </Button>

              <Link
                href="/connexion"
                className="flex items-center gap-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-sm justify-center transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("Retour à la connexion", "Back to log in")}
              </Link>
            </div>
          )}

          {/* Step 2: Code Verification */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-950/50 flex items-center justify-center">
                    <Mail className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {t("Vérification du code", "Code verification")}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    {t("Nous avons envoyé un code à", "We sent a code to")}{" "}
                    <strong className="text-slate-900 dark:text-white">{recoveryMethod === 'email' ? email : phone}</strong>
                  </p>
                </div>
              </div>

              {error && (
                <Alert variant="destructive" className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200">
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{success}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-center gap-2.5">
                {code.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      if (el) {
                        inputRefs.current[index] = el
                      }
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleCodeChange(index, e.target.value)}
                    onKeyDown={(e) => handleCodeKeyDown(index, e)}
                    onPaste={index === 0 ? handleCodePaste : undefined}
                    className="w-12 h-14 text-center text-xl font-bold rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none transition-all"
                  />
                ))}
              </div>

              <Button
                onClick={() => handleVerifyCode()}
                disabled={isLoading || code.some(digit => !digit)}
                className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                    {t("Vérification...", "Verifying...")}
                  </div>
                ) : t("Continuer", "Continue")}
              </Button>

              <div className="text-center space-y-3">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendCooldown > 0 || isLoading}
                  className="text-sm text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 disabled:text-slate-300 dark:disabled:text-slate-600 disabled:cursor-not-allowed transition-colors"
                >
                  {resendCooldown > 0
                    ? t(`Renvoyer dans ${resendCooldown}s`, `Resend in ${resendCooldown}s`)
                    : t("Vous n'avez pas reçu l'email ? Cliquez pour renvoyer", "Didn't receive the email? Click to resend")}
                </button>
                <Link
                  href="/connexion"
                  className="flex items-center gap-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-sm justify-center transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t("Retour à la connexion", "Back to log in")}
                </Link>
              </div>
            </div>
          )}

          {/* Step 3: Set New Password */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center">
                    <Lock className="w-7 h-7 text-amber-600 dark:text-amber-400" />
                  </div>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {t("Nouveau mot de passe", "New password")}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    {t("Doit contenir au moins 8 caractères.", "Must be at least 8 characters.")}
                  </p>
                </div>
              </div>

              {error && (
                <Alert variant="destructive" className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Mot de passe", "Password")}
                  </Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-11 pr-11 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-emerald-500 focus:ring-emerald-500/20"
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
                  {newPassword && (
                    <div className="flex gap-1.5 mt-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded-full transition-all ${newPassword.length >= i * 2
                            ? i <= 2 ? 'bg-amber-500' : 'bg-emerald-500'
                            : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t("Confirmer le mot de passe", "Confirm password")}
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11 pr-11 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-emerald-500 focus:ring-emerald-500/20"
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

                <Button
                  type="submit"
                  disabled={isLoading || !newPassword || !confirmPassword}
                  className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md disabled:opacity-50"
                >
                  {isLoading ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                      {t("Mise à jour...", "Updating...")}
                    </div>
                  ) : t("Réinitialiser le mot de passe", "Reset password")}
                </Button>

                <Link
                  href="/connexion"
                  className="flex items-center gap-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-sm justify-center transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t("Retour à la connexion", "Back to log in")}
                </Link>
              </form>
            </div>
          )}

          {/* Step 4: Success */}
          {step === 4 && (
            <div className="space-y-6 text-center">
              <div className="flex justify-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
                  className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center"
                >
                  <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                </motion.div>
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {t("Terminé !", "All done!")}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t("Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter.", "Your password has been reset. You can now log in.")}
                </p>
              </div>
              <Button
                onClick={() => router.push('/connexion')}
                className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm hover:shadow-md"
              >
                {t("Se connecter", "Sign in")}
              </Button>
            </div>
          )}
        </div>

        {/* Progress Indicator */}
        <div className="flex justify-center gap-2 mt-6">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-all duration-500 ${s <= step
                ? 'w-8 bg-emerald-500'
                : 'w-8 bg-slate-200 dark:bg-slate-700'
                }`}
            />
          ))}
        </div>
      </motion.div>
    </main>
  )
}
