"use client";

import { useCallback, useEffect, useState } from "react";
import { useActiveOperator, useOperators, useSwitchOperator } from "./queries/use-auth";

interface Operator {
    id: string;
    name: string;
    logo?: string | null;
    plan?: string | null;
}

export function useOperatorSwitch() {
    const [isOverlayVisible, setIsOverlayVisible] = useState(false);
    const [fromOperator, setFromOperator] = useState<Operator | null>(null);
    const [toOperator, setToOperator] = useState<Operator | null>(null);
    const [overlayTimer, setOverlayTimer] = useState<NodeJS.Timeout | null>(null);

    const activeOperator = useActiveOperator();
    const { data: operatorsData } = useOperators();
    const switchOperatorMutation = useSwitchOperator();

    const switchOperator = useCallback((operatorId: string) => {
        if (activeOperator?.id === operatorId) {
            return; // Already selected
        }

        // Find the target operator to ensure it exists
        const targetOperator = operatorsData?.operators.find(op => op.id === operatorId);
        if (!targetOperator) {
            return;
        }

        // Prevent multiple concurrent switches
        if (switchOperatorMutation.isPending) {
            return;
        }

        console.log('🔄 Starting operator switch:', {
            from: activeOperator?.name,
            to: targetOperator.name,
            operatorId
        });

        // Set up the overlay state
        setFromOperator(activeOperator);
        setToOperator(targetOperator);
        setIsOverlayVisible(true);

        // Clear any existing timer
        if (overlayTimer) {
            clearTimeout(overlayTimer);
        }

        // Use .mutate() with better error handling
        switchOperatorMutation.mutate(operatorId, {
            onSuccess: () => {
            },
            onError: (error) => {
                // Hide overlay immediately on error
                setIsOverlayVisible(false);
                setFromOperator(null);
                setToOperator(null);
                if (overlayTimer) {
                    clearTimeout(overlayTimer);
                    setOverlayTimer(null);
                }
            }
        });
    }, [activeOperator, operatorsData, switchOperatorMutation, overlayTimer]);

    const hideOverlay = useCallback(() => {
        if (overlayTimer) {
            clearTimeout(overlayTimer);
            setOverlayTimer(null);
        }
        setIsOverlayVisible(false);
        setFromOperator(null);
        setToOperator(null);
    }, []);

    // Cleanup timer on unmount
    useEffect(() => {
        return () => {
            if (overlayTimer) {
                clearTimeout(overlayTimer);
            }
        };
    }, [overlayTimer]);

    return {
        // Overlay state
        isOverlayVisible,
        fromOperator,
        toOperator,
        isLoading: switchOperatorMutation.isPending,

        // Actions
        switchOperator,
        hideOverlay,

        // Original mutation data
        isError: switchOperatorMutation.isError,
        error: switchOperatorMutation.error,
        isPending: switchOperatorMutation.isPending,
    };
} 