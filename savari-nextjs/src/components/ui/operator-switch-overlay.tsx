"use client";

import { CheckCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import stringToColor from "string-to-color";
import { cn } from "~/lib/utils";

interface Operator {
    id: string;
    name: string;
    logo?: string | null;
    plan?: string | null;
}

interface OperatorSwitchOverlayProps {
    isVisible: boolean;
    fromOperator?: Operator | null;
    toOperator?: Operator | null;
    isLoading: boolean;
    onComplete?: () => void;
}

function getInitials(name: string): string {
    return name
        .split(" ")
        .map((word) => word.charAt(0))
        .join("")
        .toUpperCase()
        .slice(0, 2);
}

export function OperatorSwitchOverlay({
    isVisible,
    fromOperator,
    toOperator,
    isLoading,
    onComplete
}: OperatorSwitchOverlayProps) {
    const [stage, setStage] = useState<'loading' | 'success' | 'hidden'>('hidden');
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isVisible && isLoading) {
            setStage('loading');
        } else if (isVisible && !isLoading && toOperator) {
            setStage('success');
            // Auto-hide after showing success
            const timer = setTimeout(() => {
                setStage('hidden');
                onComplete?.();
            }, 1500);
            return () => clearTimeout(timer);
        } else if (!isVisible) {
            setStage('hidden');
        }
    }, [isVisible, isLoading, toOperator, onComplete]);

    if (!mounted || (!isVisible && stage === 'hidden')) return null;

    const overlayContent = (
        <div
            className={cn(
                "fixed inset-0 z-[100] flex items-center justify-center",
                "bg-background/95 backdrop-blur-sm",
                "transition-all duration-500 ease-in-out",
                isVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            )}
        >
            <div className="flex flex-col items-center space-y-8 max-w-md mx-auto px-6">
                {/* From Operator (Slide Out) */}
                {fromOperator && stage === 'loading' && (
                    <div
                        className={cn(
                            "flex flex-col items-center space-y-4",
                            "transition-all duration-700 ease-in-out",
                            "transform -translate-x-full opacity-0"
                        )}
                        style={{ animationDelay: '100ms' }}
                    >
                        <div className="relative">
                            {fromOperator.logo ? (
                                <img
                                    src={fromOperator.logo}
                                    alt={fromOperator.name}
                                    className="w-16 h-16 rounded-full object-cover ring-4 ring-muted"
                                />
                            ) : (
                                <div
                                    className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold text-white ring-4 ring-muted"
                                    style={{ backgroundColor: stringToColor(fromOperator.name) }}
                                >
                                    {getInitials(fromOperator.name)}
                                </div>
                            )}
                        </div>
                        <p className="text-sm text-muted-foreground">Switching from {fromOperator.name}</p>
                    </div>
                )}

                {/* Loading State */}
                {stage === 'loading' && (
                    <div className="flex flex-col items-center space-y-6 animate-in fade-in duration-500">
                        <div className="relative">
                            <Loader2 className="w-12 h-12 animate-spin text-primary" />
                            <div className="absolute inset-0 w-12 h-12 border-2 border-primary/20 rounded-full animate-pulse" />
                        </div>
                        <div className="text-center space-y-2">
                            <h3 className="text-lg font-semibold">Switching Operator</h3>
                            <p className="text-sm text-muted-foreground">
                                {toOperator ? `Switching to ${toOperator.name}...` : 'Loading...'}
                            </p>
                        </div>
                    </div>
                )}

                {/* Success State with To Operator (Slide In) */}
                {toOperator && stage === 'success' && (
                    <div className="flex flex-col items-center space-y-6 animate-in slide-in-from-right-8 fade-in duration-700">
                        <div className="relative">
                            {toOperator.logo ? (
                                <img
                                    src={toOperator.logo}
                                    alt={toOperator.name}
                                    className="w-20 h-20 rounded-full object-cover ring-4 ring-primary/20 shadow-lg"
                                />
                            ) : (
                                <div
                                    className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white ring-4 ring-primary/20 shadow-lg"
                                    style={{ backgroundColor: stringToColor(toOperator.name) }}
                                >
                                    {getInitials(toOperator.name)}
                                </div>
                            )}
                            <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center animate-in zoom-in duration-300 delay-300">
                                <CheckCircle className="w-5 h-5 text-white" />
                            </div>
                        </div>
                        <div className="text-center space-y-2">
                            <h3 className="text-xl font-bold text-green-600">Successfully Switched!</h3>
                            <p className="text-lg font-medium">{toOperator.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {toOperator.plan && `${toOperator.plan} Plan`}
                            </p>
                        </div>
                    </div>
                )}

                {/* Progress Bar */}
                <div className="w-full max-w-xs">
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                        <div
                            className={cn(
                                "h-full bg-primary transition-all duration-1000 ease-out",
                                stage === 'loading' ? "w-2/3" : stage === 'success' ? "w-full" : "w-0"
                            )}
                        />
                    </div>
                </div>
            </div>
        </div>
    );

    return createPortal(overlayContent, document.body);
} 