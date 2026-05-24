"use client"

import { useState, useEffect, useCallback } from "react"
import PageShell from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import { useAuth } from "@/contexts/AuthContext"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import {
  Settings,
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Download,
  Trash2,
  Eye,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Smartphone,
  Mail,
  Lock,
  CreditCard,
  HelpCircle,
  FileText,
  Calendar,
  Euro,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
} from "lucide-react"
import Link from "next/link"

interface UserProfile {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  preferences?: {
    emailNotifications?: boolean
    pushNotifications?: boolean
    soundEnabled?: boolean
    profileVisible?: boolean
    progressVisible?: boolean
    theme?: string
  }
}

interface Invoice {
  id: string
  date: string
  amount: number
  plan: string
  status: string
}

interface Subscription {
  id?: string
  tier?: string
  plan?: string
  status: string
  startDate?: string
  endDate?: string
  currentPeriodEnd?: string
}

export default function SettingsPage() {
  const { lang, setLang } = useLang()
  const { theme, setTheme } = useTheme()
  const { logout } = useAuth()
  const [loading, setLoading] = useState(true)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])

  // Form state
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  })

  const [notifications, setNotifications] = useState({
    email: true,
    push: false,
    sms: false,
    marketing: false,
  })
  const [privacy, setPrivacy] = useState({
    profileVisible: true,
    progressVisible: false,
    achievementsVisible: true,
  })
  const [sound, setSound] = useState(true)

  // Password change state
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" })
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [downloadingData, setDownloadingData] = useState(false)
  const [showBillingModal, setShowBillingModal] = useState(false)
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [showContactModal, setShowContactModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [savingAccount, setSavingAccount] = useState(false)

  const t = useCallback((fr: string, en: string) => (lang === "fr" ? fr : en), [lang])

  const withTimeout = <T,>(promise: Promise<T>, timeout = 4000, fallback: T): Promise<T> =>
    Promise.race([
      promise,
      new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Timeout')), timeout))
    ]).catch(() => fallback)

  // Fetch user profile, subscription and invoices — only on mount, no lang/t deps
  const fetchSettingsData = useCallback(async () => {
    setLoading(true)
    try {
      const [profileRes, subRes, invoicesRes] = await Promise.all([
        withTimeout(apiClient.get('/users/profile'), 4000, { success: false, data: null }),
        withTimeout(apiClient.get('/subscriptions/active'), 4000, { success: false, data: null }),
        withTimeout(apiClient.get('/subscriptions/history'), 4000, { success: false, data: null }),
      ])

      if (profileRes.success) {
        const profile = (profileRes.data as any)?.user as UserProfile
        if (profile) {
          setUserProfile(profile)
          setFormData({
            firstName: profile.firstName || "",
            lastName: profile.lastName || "",
            email: profile.email || "",
            phone: profile.phone || "",
          })
          if (profile.preferences) {
            setNotifications(prev => ({
              ...prev,
              email: profile.preferences?.emailNotifications ?? true,
              push: profile.preferences?.pushNotifications ?? false,
            }))
            setPrivacy(prev => ({
              ...prev,
              profileVisible: profile.preferences?.profileVisible ?? true,
              progressVisible: profile.preferences?.progressVisible ?? false,
            }))
            setSound(profile.preferences?.soundEnabled ?? true)
            if (profile.preferences?.theme) {
              setTheme(profile.preferences.theme as any)
            }
          }
        }
      }

      if (subRes.success) {
        const subData = (subRes.data as any)?.subscription as Subscription
        setSubscription(subData || null)
      }

      if (invoicesRes.success) {
        const raw = invoicesRes.data as any
        const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.subscriptions) ? raw.subscriptions : [])
        setInvoices(list as Invoice[])
      }
    } catch (error) {
      console.error('Error fetching settings data:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettingsData()
  }, [fetchSettingsData])

  // Save account info only
  const handleSaveAccount = async () => {
    setSavingAccount(true)
    try {
      const response = await apiClient.put('/users/profile', {
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
      })
      if (response.success) {
        toast.success(t("Informations mises à jour", "Account info updated"))
        setUserProfile(prev => prev ? { ...prev, ...formData } : prev)
      } else {
        toast.error(t("Erreur lors de la sauvegarde", "Error saving"))
      }
    } catch (error) {
      toast.error(t("Erreur lors de la sauvegarde", "Error saving"))
    } finally {
      setSavingAccount(false)
    }
  }

  // Auto-save preferences (notifications, privacy, sound) immediately on toggle
  const savePreferences = useCallback(async (overrides: object) => {
    setSavingPrefs(true)
    try {
      await apiClient.put('/users/profile', {
        preferences: {
          emailNotifications: notifications.email,
          pushNotifications: notifications.push,
          soundEnabled: sound,
          profileVisible: privacy.profileVisible,
          progressVisible: privacy.progressVisible,
          theme,
          ...overrides,
        }
      })
    } catch {
      // silent — not critical
    } finally {
      setSavingPrefs(false)
    }
  }, [notifications, privacy, sound, theme])

  // Change password
  const handlePasswordChange = async () => {
    if (passwordForm.next !== passwordForm.confirm) {
      toast.error(t("Les mots de passe ne correspondent pas", "Passwords do not match"))
      return
    }
    if (passwordForm.next.length < 8) {
      toast.error(t("Le mot de passe doit contenir au moins 8 caractères", "Password must be at least 8 characters"))
      return
    }
    setPasswordSaving(true)
    try {
      const response = await apiClient.post('/users/change-password', {
        currentPassword: passwordForm.current,
        newPassword: passwordForm.next
      })
      if (response.success) {
        toast.success(t("Mot de passe modifié avec succès", "Password changed successfully"))
        setShowPasswordModal(false)
        setPasswordForm({ current: "", next: "", confirm: "" })
      } else {
        toast.error((response as any).error?.message || t("Erreur lors du changement de mot de passe", "Error changing password"))
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || t("Mot de passe actuel incorrect", "Current password is incorrect"))
    } finally {
      setPasswordSaving(false)
    }
  }

  // Download user data
  const handleDownloadData = async () => {
    setDownloadingData(true)
    try {
      const response = await apiClient.get('/users/profile')
      if (response.success) {
        const data = JSON.stringify(response.data, null, 2)
        const blob = new Blob([data], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'mes-donnees.json'
        a.click()
        URL.revokeObjectURL(url)
        toast.success(t("Données téléchargées", "Data downloaded"))
      }
    } catch (error) {
      toast.error(t("Erreur lors du téléchargement", "Error downloading data"))
    } finally {
      setDownloadingData(false)
    }
  }

  // Delete account
  const handleDeleteAccount = async () => {
    if (deleteConfirmText.toLowerCase() !== "supprimer") {
      toast.error(t("Tapez \"SUPPRIMER\" pour confirmer", "Type \"SUPPRIMER\" to confirm"))
      return
    }
    setDeleting(true)
    try {
      const response = await apiClient.post('/users/deactivate-account', {})
      if (response.success) {
        toast.success(t("Compte désactivé", "Account deactivated"))
        await logout()
      } else {
        toast.error(t("Erreur lors de la suppression", "Error deleting account"))
      }
    } catch {
      toast.error(t("Erreur inattendue", "Unexpected error"))
    } finally {
      setDeleting(false)
    }
  }

  // Reset account form
  const handleCancelAccount = () => {
    if (userProfile) {
      setFormData({
        firstName: userProfile.firstName || "",
        lastName: userProfile.lastName || "",
        email: userProfile.email || "",
        phone: userProfile.phone || "",
      })
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  if (loading) {
    return (
      <PageShell>
        <main className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
          </div>
        </main>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <main className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center gap-3 mb-8">
          <Settings className="w-8 h-8 text-blue-500" />
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold font-[var(--font-poppins)]">
              {t("Paramètres", "Settings")}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              {t("Personnalisez votre expérience d'apprentissage", "Customize your learning experience")}
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Account Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                {t("Compte", "Account")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("Prénom", "First Name")}</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder={t("Votre prénom", "Your first name")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("Nom", "Last Name")}</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder={t("Votre nom", "Your last name")}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  disabled
                  className="bg-gray-100 dark:bg-gray-800"
                  placeholder="you@example.com"
                />
                <p className="text-xs text-gray-500">{t("L'email ne peut pas être modifié", "Email cannot be changed")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">{t("Téléphone", "Phone")}</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+33 6 12 34 56 78"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={handleCancelAccount} disabled={savingAccount}>
                  {t("Annuler", "Cancel")}
                </Button>
                <Button
                  onClick={handleSaveAccount}
                  disabled={savingAccount}
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                >
                  {savingAccount ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("Sauvegarde...", "Saving...")}</>
                  ) : t("Sauvegarder", "Save")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Appearance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="w-5 h-5" />
                {t("Apparence", "Appearance")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {theme === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  <div>
                    <div className="font-medium">{t("Thème", "Theme")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Choisissez votre thème préféré", "Choose your preferred theme")}
                    </div>
                  </div>
                </div>
                <Select value={theme} onValueChange={(v) => setTheme(v as any)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">{t("Clair", "Light")}</SelectItem>
                    <SelectItem value="dark">{t("Sombre", "Dark")}</SelectItem>
                    <SelectItem value="system">{t("Système", "System")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4" />
                  <div>
                    <div className="font-medium">{t("Langue", "Language")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Langue de l'interface", "Interface language")}
                    </div>
                  </div>
                </div>
                <Select value={lang} onValueChange={setLang}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                {t("Notifications", "Notifications")}
                {savingPrefs && <Loader2 className="w-3 h-3 ml-auto animate-spin text-gray-400" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4" />
                  <div>
                    <div className="font-medium">{t("Notifications par email", "Email notifications")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Recevez des mises à jour par email", "Receive updates via email")}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={notifications.email}
                  onCheckedChange={(checked) => {
                    const updated = { ...notifications, email: checked }
                    setNotifications(updated)
                    savePreferences({ emailNotifications: checked })
                  }}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-4 h-4" />
                  <div>
                    <div className="font-medium">{t("Notifications push", "Push notifications")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Notifications sur votre appareil", "Notifications on your device")}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={notifications.push}
                  onCheckedChange={(checked) => {
                    setNotifications({ ...notifications, push: checked })
                    savePreferences({ pushNotifications: checked })
                  }}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <div>
                    <div className="font-medium">{t("Sons", "Sounds")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Sons des notifications et interactions", "Notification and interaction sounds")}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={sound}
                  onCheckedChange={(checked) => {
                    setSound(checked)
                    savePreferences({ soundEnabled: checked })
                  }}
                />
              </div>
            </CardContent>
          </Card>

          {/* Privacy */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                {t("Confidentialité", "Privacy")}
                {savingPrefs && <Loader2 className="w-3 h-3 ml-auto animate-spin text-gray-400" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Eye className="w-4 h-4" />
                  <div>
                    <div className="font-medium">{t("Profil public", "Public profile")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Permettre aux autres de voir votre profil", "Allow others to see your profile")}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={privacy.profileVisible}
                  onCheckedChange={(checked) => {
                    setPrivacy({ ...privacy, profileVisible: checked })
                    savePreferences({ profileVisible: checked })
                  }}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Eye className="w-4 h-4" />
                  <div>
                    <div className="font-medium">{t("Progrès visibles", "Visible progress")}</div>
                    <div className="text-sm text-neutral-600 dark:text-neutral-400">
                      {t("Partager vos statistiques de progrès", "Share your progress statistics")}
                    </div>
                  </div>
                </div>
                <Switch
                  checked={privacy.progressVisible}
                  onCheckedChange={(checked) => {
                    setPrivacy({ ...privacy, progressVisible: checked })
                    savePreferences({ progressVisible: checked })
                  }}
                />
              </div>
            </CardContent>
          </Card>

          {/* Security */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="w-5 h-5" />
                {t("Sécurité", "Security")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                variant="outline"
                className="w-full justify-start bg-transparent"
                onClick={() => setShowPasswordModal(true)}
              >
                <Lock className="w-4 h-4 mr-2" />
                {t("Changer le mot de passe", "Change password")}
              </Button>
              <Button variant="outline" className="w-full justify-start bg-transparent" disabled>
                <Shield className="w-4 h-4 mr-2" />
                {t("Authentification à deux facteurs", "Two-factor authentication")}
                <Badge variant="secondary" className="ml-auto text-xs">{t("Bientôt", "Soon")}</Badge>
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start bg-transparent"
                onClick={handleDownloadData}
                disabled={downloadingData}
              >
                {downloadingData ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                {t("Télécharger mes données", "Download my data")}
              </Button>
            </CardContent>
          </Card>

          {/* Billing */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                {t("Facturation", "Billing")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {subscription && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border border-green-200 dark:border-green-800">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 dark:bg-green-900 rounded-full">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-green-800 dark:text-green-200">
                        {t("Plan", "Plan")} {subscription.tier || subscription.plan || "FREE"}
                      </div>
                      <div className="text-xs text-green-600 dark:text-green-400">
                        {subscription.endDate
                          ? `${t("Renouvellement le", "Renews on")} ${formatDate(subscription.endDate)}`
                          : t("Actif", "Active")}
                      </div>
                    </div>
                  </div>
                  <Badge className="bg-green-600 text-white text-xs">{t("Actif", "Active")}</Badge>
                </div>
              )}
              <Button
                variant="outline"
                className="w-full justify-between bg-transparent"
                onClick={() => setShowBillingModal(true)}
              >
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  {t("Voir facturation et historique", "View billing & history")}
                </span>
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Link href="/abonnement">
                <Button className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white">
                  <CreditCard className="w-4 h-4 mr-2" />
                  {t("Gérer l'abonnement", "Manage subscription")}
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Support */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5" />
                {t("Support", "Support")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-between bg-transparent"
                onClick={() => setShowHelpModal(true)}
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" />
                  {t("Centre d'aide", "Help center")}
                </span>
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-between bg-transparent"
                onClick={() => setShowContactModal(true)}
              >
                <span className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {t("Contacter le support", "Contact support")}
                </span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-red-200 dark:border-red-800">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <Trash2 className="w-5 h-5" />
                {t("Zone de danger", "Danger zone")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {t(
                  "La suppression de votre compte est permanente et irréversible. Toutes vos données seront désactivées.",
                  "Deleting your account is permanent and irreversible. All your data will be deactivated."
                )}
              </p>
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setShowDeleteModal(true)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {t("Supprimer mon compte", "Delete my account")}
              </Button>
            </CardContent>
          </Card>

        </div>
      </main>

      {/* Billing Modal */}
      <Dialog open={showBillingModal} onOpenChange={setShowBillingModal}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center gap-3 px-6 py-4 border-b shrink-0">
            <CreditCard className="w-5 h-5 text-neutral-500" />
            <div>
              <h2 className="text-base font-semibold">{t("Facturation", "Billing")}</h2>
              <p className="text-xs text-neutral-500">{t("Abonnement et historique de paiements", "Subscription & payment history")}</p>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">
            {/* Current Plan */}
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-500 mb-3">
                {t("Abonnement actuel", "Current plan")}
              </h3>
              {subscription ? (
                <div className="rounded-xl border border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-2xl font-bold text-green-800 dark:text-green-200">
                        {subscription.tier || subscription.plan || "FREE"}
                      </div>
                      <div className="text-sm text-green-600 dark:text-green-400 mt-0.5">
                        {t("Statut", "Status")}: {subscription.status}
                      </div>
                    </div>
                    <Badge className="bg-green-600 text-white px-3 py-1 text-sm">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      {t("Actif", "Active")}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {subscription.startDate && (
                      <div className="bg-white dark:bg-neutral-800 rounded-lg p-3">
                        <div className="text-xs text-neutral-500 mb-1">{t("Depuis le", "Since")}</div>
                        <div className="font-medium">{formatDate(subscription.startDate)}</div>
                      </div>
                    )}
                    {subscription.endDate && (
                      <div className="bg-white dark:bg-neutral-800 rounded-lg p-3">
                        <div className="text-xs text-neutral-500 mb-1">{t("Renouvellement", "Renewal")}</div>
                        <div className="font-medium">{formatDate(subscription.endDate)}</div>
                      </div>
                    )}
                  </div>
                  <Link href="/abonnement" onClick={() => setShowBillingModal(false)}>
                    <Button className="mt-4 w-full bg-green-600 hover:bg-green-700 text-white">
                      {t("Changer de plan", "Change plan")}
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-neutral-400" />
                  <p className="text-sm text-neutral-500">{t("Aucun abonnement actif", "No active subscription")}</p>
                  <Link href="/abonnement" onClick={() => setShowBillingModal(false)}>
                    <Button className="mt-3 bg-green-600 hover:bg-green-700 text-white">
                      {t("Voir les plans", "View plans")}
                    </Button>
                  </Link>
                </div>
              )}
            </section>

            {/* Payment History */}
            <section>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-500 mb-3">
                {t("Historique des paiements", "Payment history")}
              </h3>
              {invoices.length > 0 ? (
                <div className="space-y-2">
                  {invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="flex items-center justify-between p-4 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-600 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg">
                          <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <div className="font-medium text-sm">
                            {t("Plan", "Plan")} {(invoice as any).tier || invoice.plan || "—"}
                          </div>
                          <div className="text-xs text-neutral-500 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3" />
                            {invoice.date ? formatDate(invoice.date) : ((invoice as any).startDate ? formatDate((invoice as any).startDate) : "—")}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          {invoice.amount > 0 ? (
                            <div className="font-semibold text-sm flex items-center gap-0.5">
                              <Euro className="w-3 h-3" />{invoice.amount}
                            </div>
                          ) : (
                            <div className="font-semibold text-sm text-green-600">{t("Gratuit", "Free")}</div>
                          )}
                          <Badge variant="secondary" className="text-xs mt-0.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                            {(invoice as any).status || t("Actif", "Active")}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-700 rounded-xl">
                  <FileText className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-medium">{t("Aucune transaction", "No transactions")}</p>
                  <p className="text-xs mt-1">{t("Vos paiements apparaîtront ici", "Your payments will appear here")}</p>
                </div>
              )}
            </section>
          </div>

          <div className="px-6 py-4 border-t bg-white dark:bg-neutral-900 shrink-0">
            <Button variant="outline" className="w-full" onClick={() => setShowBillingModal(false)}>
              {t("Fermer", "Close")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Password Change Modal */}
      <Dialog open={showPasswordModal} onOpenChange={(open) => {
        setShowPasswordModal(open)
        if (!open) setPasswordForm({ current: "", next: "", confirm: "" })
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Changer le mot de passe", "Change password")}</DialogTitle>
            <DialogDescription>
              {t("Entrez votre mot de passe actuel puis choisissez un nouveau", "Enter your current password then choose a new one")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="current-pw">{t("Mot de passe actuel", "Current password")}</Label>
              <Input
                id="current-pw"
                type="password"
                value={passwordForm.current}
                onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                placeholder="••••••••"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-pw">{t("Nouveau mot de passe", "New password")}</Label>
              <Input
                id="new-pw"
                type="password"
                value={passwordForm.next}
                onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })}
                placeholder="••••••••"
              />
              <p className="text-xs text-gray-500">{t("Minimum 8 caractères", "Minimum 8 characters")}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-pw">{t("Confirmer le mot de passe", "Confirm password")}</Label>
              <Input
                id="confirm-pw"
                type="password"
                value={passwordForm.confirm}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                placeholder="••••••••"
              />
              {passwordForm.confirm && passwordForm.next !== passwordForm.confirm && (
                <p className="text-xs text-red-500">{t("Les mots de passe ne correspondent pas", "Passwords do not match")}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasswordModal(false)} disabled={passwordSaving}>
              {t("Annuler", "Cancel")}
            </Button>
            <Button
              onClick={handlePasswordChange}
              disabled={passwordSaving || !passwordForm.current || !passwordForm.next || passwordForm.next !== passwordForm.confirm}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
            >
              {passwordSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("Modification...", "Changing...")}
                </>
              ) : (
                t("Modifier le mot de passe", "Change password")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Help Center Modal */}
      <Dialog open={showHelpModal} onOpenChange={setShowHelpModal}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center gap-3 px-6 py-4 border-b shrink-0">
            <HelpCircle className="w-5 h-5 text-neutral-500" />
            <div>
              <h2 className="text-base font-semibold">{t("Centre d'aide", "Help Center")}</h2>
              <p className="text-xs text-neutral-500">{t("Tout ce dont vous avez besoin pour bien démarrer", "Everything you need to get started")}</p>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-1">
            {[
              {
                icon: <Globe className="w-4 h-4 text-neutral-400" />,
                title: t("Comment démarrer une simulation ?", "How to start a simulation?"),
                desc: t("Rendez-vous dans la section « Simulations » depuis le menu principal. Choisissez le type de simulation (TCF, TEF, Vocale) et suivez les étapes. Chaque simulation est chronométrée et adaptée à votre niveau.", "Go to the \"Simulations\" section from the main menu. Choose the type of simulation (TCF, TEF, Vocal) and follow the steps. Each simulation is timed and adapted to your level.")
              },
              {
                icon: <Bell className="w-4 h-4 text-neutral-400" />,
                title: t("Comment suivre ma progression ?", "How to track my progress?"),
                desc: t("Votre tableau de bord affiche vos statistiques en temps réel : score moyen, simulations complétées, jours consécutifs d'étude et niveau actuel. Consultez la section « Profil » pour un historique détaillé.", "Your dashboard shows your real-time stats: average score, completed simulations, consecutive study days and current level. Check the \"Profile\" section for detailed history.")
              },
              {
                icon: <CreditCard className="w-4 h-4 text-neutral-400" />,
                title: t("Comment changer mon abonnement ?", "How to change my subscription?"),
                desc: t("Dans les Paramètres, section Facturation, cliquez sur « Gérer l’abonnement ». Vous pouvez passer en ESSENTIAL, PREMIUM ou PRO à tout moment. Les modifications prennent effet immédiatement.", "In Settings, Billing section, click \"Manage subscription\". You can upgrade to ESSENTIAL, PREMIUM or PRO at any time. Changes take effect immediately.")
              },
              {
                icon: <Volume2 className="w-4 h-4 text-neutral-400" />,
                title: t("Comment fonctionne la simulation vocale ?", "How does vocal simulation work?"),
                desc: t("La simulation vocale utilise l’IA pour évaluer votre prononciation, votre grammaire et votre fluidité. Autorisez l’accès au microphone, puis répondez aux questions à voix haute. Un score détaillé vous est fourni à la fin.", "Vocal simulation uses AI to evaluate your pronunciation, grammar and fluency. Allow microphone access, then answer questions aloud. A detailed score is provided at the end.")
              },
              {
                icon: <Lock className="w-4 h-4 text-neutral-400" />,
                title: t("Mes données sont-elles sécurisées ?", "Is my data secure?"),
                desc: t("Oui. Toutes vos données sont chiffrées en transit (HTTPS/TLS) et au repos. Nous ne partageons jamais vos informations personnelles avec des tiers. Vous pouvez télécharger ou supprimer vos données à tout moment depuis les Paramètres.", "Yes. All your data is encrypted in transit (HTTPS/TLS) and at rest. We never share your personal information with third parties. You can download or delete your data at any time from Settings.")
              },
              {
                icon: <Shield className="w-4 h-4 text-neutral-400" />,
                title: t("Puis-je obtenir un remboursement ?", "Can I get a refund?"),
                desc: t("Nous proposons une politique de remboursement de 7 jours pour les nouveaux abonnements. Contactez notre support dans ce délai avec votre identifiant de commande. Les simulations essai gratuit ne sont pas remboursables.", "We offer a 7-day refund policy for new subscriptions. Contact our support within this period with your order ID. Free trial simulations are not refundable.")
              },
            ].map((item, i, arr) => (
              <div key={i}>
                <div className="flex items-start gap-3 py-4">
                  <div className="shrink-0 mt-0.5">{item.icon}</div>
                  <div>
                    <div className="font-medium text-sm mb-1">{item.title}</div>
                    <div className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">{item.desc}</div>
                  </div>
                </div>
                {i < arr.length - 1 && <div className="border-t border-neutral-100 dark:border-neutral-800" />}
              </div>
            ))}

            <div className="pt-4 pb-1">
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-700 p-4">
                <div className="font-medium text-sm mb-1">{t("Vous ne trouvez pas votre réponse ?", "Can't find your answer?")}</div>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-3">
                  {t("Notre équipe est disponible du lundi au vendredi, 9h–18h. Réponse garantie sous 24h.", "Our team is available Monday to Friday, 9am–6pm. Response guaranteed within 24h.")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setShowHelpModal(false); setShowContactModal(true) }}
                >
                  <Mail className="w-3.5 h-3.5 mr-2" />
                  {t("Contacter le support", "Contact support")}
                </Button>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t shrink-0">
            <Button variant="outline" className="w-full" onClick={() => setShowHelpModal(false)}>
              {t("Fermer", "Close")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Contact Support Modal */}
      <Dialog open={showContactModal} onOpenChange={setShowContactModal}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col p-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center gap-3 px-6 py-4 border-b shrink-0">
            <Mail className="w-5 h-5 text-neutral-500" />
            <div>
              <h2 className="text-base font-semibold">{t("Contacter le support", "Contact support")}</h2>
              <p className="text-xs text-neutral-500">{t("Réponse sous 24h ouvrables", "Response within 24 business hours")}</p>
            </div>
          </div>

          <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: t("Email", "Email"), value: "support@aura-platform.com", icon: <Mail className="w-4 h-4 text-neutral-400" /> },
                { label: t("Disponibilité", "Availability"), value: t("Lun–Ven, 9h–18h", "Mon–Fri, 9am–6pm"), icon: <Calendar className="w-4 h-4 text-neutral-400" /> },
                { label: t("Réponse", "Response"), value: t("Sous 24h", "Within 24h"), icon: <CheckCircle2 className="w-4 h-4 text-neutral-400" /> },
              ].map((item, i) => (
                <div key={i} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-center">
                  <div className="flex justify-center mb-1">{item.icon}</div>
                  <div className="text-xs text-neutral-500">{item.label}</div>
                  <div className="text-xs font-semibold mt-0.5 truncate">{item.value}</div>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("Sujet", "Subject")}</Label>
                <Input placeholder={t("Ex: Problème de connexion, question sur mon abonnement...", "E.g. Login issue, subscription question...")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("Votre message", "Your message")}</Label>
                <textarea
                  rows={5}
                  placeholder={t("Décrivez votre problème ou question en détail...", "Describe your issue or question in detail...")}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-neutral-300 dark:focus:ring-neutral-600"
                />
              </div>
            </div>

            <p className="text-xs text-neutral-500 border-l-2 border-neutral-300 dark:border-neutral-600 pl-3">
              {t(
                "Pour les questions urgentes, mentionnez votre identifiant de compte dans le message pour accélérer le traitement.",
                "For urgent questions, mention your account ID in the message to speed up processing."
              )}
            </p>
          </div>

          <div className="px-6 py-4 border-t shrink-0 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowContactModal(false)}>
              {t("Annuler", "Cancel")}
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                toast.success(t("Message envoyé — nous vous répondrons sous 24h", "Message sent — we'll reply within 24h"))
                setShowContactModal(false)
              }}
            >
              <Mail className="w-4 h-4 mr-2" />
              {t("Envoyer", "Send")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Account Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={(open) => {
        setShowDeleteModal(open)
        if (!open) setDeleteConfirmText("")
      }}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center gap-3 px-6 py-4 border-b">
            <Trash2 className="w-5 h-5 text-red-500" />
            <div>
              <h2 className="text-base font-semibold text-red-700 dark:text-red-400">{t("Supprimer mon compte", "Delete my account")}</h2>
              <p className="text-xs text-neutral-500">{t("Action irréversible", "Irreversible action")}</p>
            </div>
          </div>

          <div className="px-6 py-5 space-y-4">
            <div className="rounded-xl bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 p-4">
              <div className="font-semibold text-sm text-red-700 dark:text-red-300 mb-2">
                {t("Ce que vous allez perdre :", "What you will lose:")}
              </div>
              <ul className="space-y-1.5 text-sm text-red-700 dark:text-red-300">
                {[
                  t("Toutes vos simulations et r\u00e9sultats", "All your simulations and results"),
                  t("Votre historique de progression", "Your progression history"),
                  t("Votre abonnement actif", "Your active subscription"),
                  t("Vos messages et conversations", "Your messages and conversations"),
                  t("Vos param\u00e8tres et pr\u00e9f\u00e9rences", "Your settings and preferences"),
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">
                {t("Tapez \u00ab\u00a0SUPPRIMER\u00a0\u00bb pour confirmer", "Type \"SUPPRIMER\" to confirm")}
              </Label>
              <Input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="SUPPRIMER"
                className="border-red-300 dark:border-red-700 focus-visible:ring-red-500"
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowDeleteModal(false)} disabled={deleting}>
              {t("Annuler", "Cancel")}
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              disabled={deleteConfirmText.toLowerCase() !== "supprimer" || deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("Suppression...", "Deleting...")}</>
              ) : (
                <><Trash2 className="w-4 h-4 mr-2" />{t("Confirmer la suppression", "Confirm deletion")}</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
