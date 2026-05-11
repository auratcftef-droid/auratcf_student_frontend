"use client"

import Image from "next/image"
import { useState } from "react"

interface AuraLogoProps {
  className?: string
  width?: number
  height?: number
  alt?: string
  priority?: boolean
  style?: React.CSSProperties
  variant?: "auto" | "white" | "dark"
}

export default function AuraLogo({
  className = "h-20 w-auto",
  width = 1000,
  height = 300,
  alt = "AURA.CM Logo",
  priority = false,
  style,
  variant = "auto"
}: AuraLogoProps) {
  const [imageError, setImageError] = useState(false)

  if (imageError) {
    return (
      <div className={`${className} flex items-center justify-center bg-gradient-to-r from-[#2ECC71] to-[#27c066] rounded-lg p-4`}>
        <span className="text-white font-bold text-xl">AURA.CM</span>
      </div>
    )
  }

  if (variant === "white") {
    return (
      <Image
        src="/logo/whiteaura.png"
        alt={alt}
        width={width}
        height={height}
        className={className}
        priority={priority}
        onError={() => setImageError(true)}
        style={{ filter: 'none', ...style }}
      />
    )
  }

  if (variant === "dark") {
    return (
      <Image
        src="/logo/logo-dark.png"
        alt={alt}
        width={width}
        height={height}
        className={className}
        priority={priority}
        onError={() => setImageError(true)}
        style={{ filter: 'none', ...style }}
      />
    )
  }

  // Auto variant: Dark logo in light mode, White logo in dark mode
  return (
    <>
      <Image
        src="/logo/logo-dark.png"
        alt={alt}
        width={width}
        height={height}
        className={`dark:hidden ${className}`}
        priority={priority}
        onError={() => setImageError(true)}
        style={{ filter: 'none', transform: 'scale(1.8)', transformOrigin: '16% center' }}
      />
      <Image
        src="/logo/whiteaura.png"
        alt={alt}
        width={width}
        height={height}
        className={`hidden dark:block ${className}`}
        priority={priority}
        onError={() => setImageError(true)}
        style={{ filter: 'none' }}
      />
    </>
  )
}
