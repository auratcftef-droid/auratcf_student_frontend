// @ts-nocheck
import { useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import confetti from "canvas-confetti"
import { X, Trophy, Share2 } from "lucide-react" // Icons
import { Button } from "./ui/button"
import { Card } from "./ui/card"

interface Achievement {
    id: string
    title: string
    description: string
    icon: string
    points: number
    color: string
}

interface AchievementPopupProps {
    achievement: Achievement | null
    onClose: () => void
}

export function AchievementPopup({ achievement, onClose }: AchievementPopupProps) {
    useEffect(() => {
        if (achievement) {
            // Trigger confetti
            const duration = 3000
            const end = Date.now() + duration

            const frame = () => {
                confetti({
                    particleCount: 2,
                    angle: 60,
                    spread: 55,
                    origin: { x: 0 },
                    colors: [achievement.color || '#FFD700', '#ffffff']
                })
                confetti({
                    particleCount: 2,
                    angle: 120,
                    spread: 55,
                    origin: { x: 1 },
                    colors: [achievement.color || '#FFD700', '#ffffff']
                })

                if (Date.now() < end) {
                    requestAnimationFrame(frame)
                }
            }
            frame()

            // Auto close after 8 seconds if not interacted
            const timer = setTimeout(() => {
                onClose()
            }, 8000)
            return () => clearTimeout(timer)
        }
    }, [achievement, onClose])

    return (
        <AnimatePresence>
            {achievement && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <motion.div
                        initial={{ scale: 0.5, opacity: 0, y: 100 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.8, opacity: 0, y: -100 }}
                        transition={{ type: "spring", damping: 15 }}
                        className="w-full max-w-md"
                    >
                        <Card className="relative overflow-hidden border-2 border-yellow-400/50 shadow-2xl bg-gradient-to-br from-background to-yellow-50/10 dark:to-yellow-900/10">
                            {/* Background Glow */}
                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--primary-color)/0.1,transparent_70%)]" />

                            <div className="relative p-6 text-center space-y-6">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="absolute right-2 top-2 hover:bg-transparent"
                                    onClick={onClose}
                                >
                                    <X className="h-4 w-4" />
                                </Button>

                                <motion.div
                                    initial={{ rotate: -180, scale: 0 }}
                                    animate={{ rotate: 0, scale: 1 }}
                                    transition={{ delay: 0.2, type: "spring" }}
                                    className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-yellow-300 to-yellow-600 flex items-center justify-center shadow-lg transform -rotate-6"
                                >
                                    <span className="text-4xl filter drop-shadow-md">
                                        {achievement.icon || "🏆"}
                                    </span>
                                </motion.div>

                                <div className="space-y-2">
                                    <motion.h2
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.3 }}
                                        className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-yellow-500 to-amber-600"
                                    >
                                        Nouveau Succès !
                                    </motion.h2>
                                    <motion.h3
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.4 }}
                                        className="text-xl font-semibold text-foreground"
                                    >
                                        {achievement.title}
                                    </motion.h3>
                                    <motion.p
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.5 }}
                                        className="text-muted-foreground"
                                    >
                                        {achievement.description}
                                    </motion.p>
                                </div>

                                <motion.div
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.6 }}
                                    className="flex items-center justify-center gap-2 text-sm font-medium text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30 py-2 px-4 rounded-full mx-auto w-fit"
                                >
                                    <Trophy className="h-4 w-4 fill-current" />
                                    <span>+{achievement.points} XP</span>
                                </motion.div>

                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.7 }}
                                    className="flex gap-3 pt-2"
                                >
                                    <Button className="flex-1 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 text-white border-0" onClick={onClose}>
                                        Génial !
                                    </Button>
                                    <Button variant="outline" size="icon" title="Partager">
                                        <Share2 className="h-4 w-4" />
                                    </Button>
                                </motion.div>
                            </div>
                        </Card>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}
