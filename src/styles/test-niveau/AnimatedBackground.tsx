"use client"

import React from 'react'

export function AnimatedBackground() {
    return (
        <div className="absolute inset-0 -z-10 overflow-hidden">
            {/* Clean white/light gray background */}
            <div className="absolute inset-0 bg-white" />

            {/* Very subtle grid pattern overlay */}
            <div
                className="absolute inset-0 opacity-[0.02]"
                style={{
                    backgroundImage: `
            linear-gradient(to right, #000 1px, transparent 1px),
            linear-gradient(to bottom, #000 1px, transparent 1px)
          `,
                    backgroundSize: '4rem 4rem'
                }}
            />
        </div>
    )
}
