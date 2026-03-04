"use client"

import { createContext, useContext, useState } from "react"

type SettingsContextType = {
    activeItem: string
    setActiveItem: (item: string) => void
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined)

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const [activeItem, setActiveItem] = useState("Operator Settings")

    return (
        <SettingsContext.Provider value={{ activeItem, setActiveItem }}>
            {children}
        </SettingsContext.Provider>
    )
}

export function useSettings() {
    const context = useContext(SettingsContext)
    if (!context) {
        throw new Error("useSettings must be used within a Settings Provider")
    }
    return context
} 