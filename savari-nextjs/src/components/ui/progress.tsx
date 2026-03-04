"use client";

import { cn } from "~/lib/utils";

interface Props extends React.HTMLAttributes<HTMLDivElement> {
    value?: number; // 0-100
}

export function Progress({ value = 0, className, ...props }: Props) {
    return (
        <div className={cn("w-full rounded bg-muted/40 h-2", className)} {...props}>
            <div
                className="h-full rounded bg-primary transition-all"
                style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
            />
        </div>
    );
} 