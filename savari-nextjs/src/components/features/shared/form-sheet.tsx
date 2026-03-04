"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "~/components/ui/sheet"

interface FormSheetProps {
    triggerButton?: {
        className?: string
        label: string
        icon?: ReactNode
        variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link"
    }
    title: string
    children: ReactNode
    onOpenChange?: (open: boolean) => void
    open?: boolean
    side?: "top" | "right" | "bottom" | "left"
    className?: string
}

export function FormSheet({
    triggerButton,
    title,
    children,
    onOpenChange,
    open: controlledOpen,
    side = "right",
    className,
}: FormSheetProps) {
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false)

    // Determine if the component is controlled or uncontrolled
    const isControlled = controlledOpen !== undefined && onOpenChange !== undefined
    const open = isControlled ? controlledOpen : uncontrolledOpen

    const handleOpenChange = (newOpen: boolean) => {
        if (isControlled) {
            onOpenChange?.(newOpen)
        } else {
            setUncontrolledOpen(newOpen)
        }
    }

    return (
        <Sheet open={open} onOpenChange={handleOpenChange}>
            {triggerButton && (
                <SheetTrigger asChild>
                    <Button
                        variant={triggerButton.variant ?? "outline"}
                        className={`gap-2 ${triggerButton.className}`}
                    >
                        {triggerButton.icon}
                        {triggerButton.label}
                    </Button>
                </SheetTrigger>
            )}
            <SheetContent side={side} className={className}>
                <SheetHeader>
                    <SheetTitle>{title}</SheetTitle>
                </SheetHeader>
                <div className="px-2 mx-2 overflow-y-auto" aria-describedby={title}>
                    {children}
                </div>
            </SheetContent>
        </Sheet>
    )
} 