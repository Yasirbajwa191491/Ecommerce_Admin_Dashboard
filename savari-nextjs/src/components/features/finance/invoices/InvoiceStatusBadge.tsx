import { CheckCircleIcon, ClockIcon, CreditCardIcon, XCircleIcon } from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { cn } from "~/lib/utils";

interface InvoiceStatusBadgeProps {
    status: string;
    paidAmount?: number;
    totalAmount?: number;
    currencySign?: string;
    showAmounts?: boolean;
    className?: string;
    variant?: "default" | "compact" | "detailed";
}

export function InvoiceStatusBadge({
    status,
    paidAmount = 0,
    totalAmount = 0,
    currencySign = "£",
    showAmounts = false,
    className = "",
    variant = "default"
}: InvoiceStatusBadgeProps) {
    const dueAmount = totalAmount - paidAmount;

    // Status configurations
    const statusConfig = {
        "Paid": {
            color: "bg-green-100 text-green-800 border-green-200",
            icon: CheckCircleIcon,
            label: "Paid"
        },
        "Unpaid": {
            color: "bg-amber-100 text-amber-800 border-amber-200",
            icon: ClockIcon,
            label: "Unpaid"
        },
        "Part Paid": {
            color: "bg-blue-100 text-blue-800 border-blue-200",
            icon: CreditCardIcon,
            label: "Part Paid"
        },
        "Overpaid": {
            color: "bg-purple-100 text-purple-800 border-purple-200",
            icon: CreditCardIcon,
            label: "Overpaid"
        },
        "Voided": {
            color: "bg-gray-100 text-gray-800 border-gray-200",
            icon: XCircleIcon,
            label: "Voided"
        },
        "Credit": {
            color: "bg-indigo-100 text-indigo-800 border-indigo-200",
            icon: CreditCardIcon,
            label: "Credit"
        }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig["Unpaid"];
    const Icon = config.icon;

    if (variant === "compact") {
        return (
            <Badge className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border",
                config.color,
                className
            )}>
                <Icon className="h-3 w-3" />
                {config.label}
            </Badge>
        );
    }

    if (variant === "detailed") {
        return (
            <div className={cn(
                "inline-flex flex-col gap-1 p-3 rounded-lg border",
                config.color.replace("100", "50").replace("800", "700"),
                className
            )}>
                <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span className="text-sm font-medium">{config.label}</span>
                </div>
                {showAmounts && (
                    <div className="text-xs space-y-0.5">
                        <div className="flex justify-between">
                            <span>Due:</span>
                            <span className="font-mono">{currencySign}{dueAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Total:</span>
                            <span className="font-mono">{currencySign}{totalAmount.toFixed(2)}</span>
                        </div>
                        {paidAmount > 0 && (
                            <div className="flex justify-between text-green-600">
                                <span>Paid:</span>
                                <span className="font-mono">{currencySign}{paidAmount.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }

    // Default variant
    return (
        <div className={cn(
            "inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium",
            config.color,
            className
        )}>
            <Icon className="h-4 w-4" />
            <div className="flex flex-col">
                <span>{config.label}</span>
                {showAmounts && (
                    <span className="text-xs font-mono opacity-90">
                        Due: {currencySign}{dueAmount.toFixed(2)}
                    </span>
                )}
            </div>
        </div>
    );
} 