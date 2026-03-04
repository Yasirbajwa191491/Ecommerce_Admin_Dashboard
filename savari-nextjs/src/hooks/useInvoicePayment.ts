"use client";

import { useCallback, useTransition } from "react";
import { createInvoiceIntentAction } from "~/app/server/invoiceIntent";

export function useInvoicePayment(operatorId: string, hashedInvoiceId: string) {
    const [isPending, startTransition] = useTransition();

    const getStripeData = useCallback(async (amount: number) => {
        return await createInvoiceIntentAction(operatorId, hashedInvoiceId, amount);
    }, [operatorId, hashedInvoiceId]);

    const getStripeDataWithTransition = useCallback((amount: number) => {
        return new Promise<{ clientSecret: string; publishableKey: string }>((resolve, reject) => {
            startTransition(async () => {
                try {
                    const result = await getStripeData(amount);
                    resolve(result as { clientSecret: string; publishableKey: string });
                } catch (error) {
                    reject(error);
                }
            });
        });
    }, [getStripeData, startTransition]);

    return { getStripeData: getStripeDataWithTransition, isPending };
} 