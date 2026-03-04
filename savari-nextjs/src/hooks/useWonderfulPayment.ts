"use client";

import { useCallback, useTransition } from "react";
import { createWonderfulIntentAction } from "~/app/server/wonderfulIntent";

export function useWonderfulPayment(operatorId: string, hashedInvoiceId: string) {
    const [isPending, startTransition] = useTransition();

    const getWonderfulData = useCallback(async (amount: number) => {
        return await createWonderfulIntentAction(operatorId, hashedInvoiceId, amount);
    }, [operatorId, hashedInvoiceId]);

    const getWonderfulDataWithTransition = useCallback((amount: number) => {
        return new Promise<{ paymentIntentId: string; paymentUrl: string }>((resolve, reject) => {
            startTransition(async () => {
                try {
                    const result = await getWonderfulData(amount);
                    resolve(result as { paymentIntentId: string; paymentUrl: string });
                } catch (error) {
                    reject(error);
                }
            });
        });
    }, [getWonderfulData, startTransition]);

    return { getWonderfulData: getWonderfulDataWithTransition, isPending };
} 