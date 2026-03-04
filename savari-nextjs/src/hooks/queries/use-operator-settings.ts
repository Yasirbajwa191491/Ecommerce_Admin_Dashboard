"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { SettingsData } from "~/lib/validations/operator-settings"
import { getOperatorSettings, updateOperatorSettings } from "~/server/operator_settings"
import { useActiveOperator } from './use-auth'

// Query Keys
const QUERY_KEYS = {
    operatorSettings: (operatorId: string | null) => ["operator-settings", operatorId] as const,
}

// ✅ Fetch Operator Settings
export function useOperatorSettings() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: QUERY_KEYS.operatorSettings(activeOperator?.id || "unknown"),
        queryFn: async () => {
            // Direct server function call - operator context handled internally
            const result = await getOperatorSettings();
            return result;
        },
        enabled: true, // Always enabled since server handles operator context
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    })
}

// ✅ Update Operator Settings
export function useUpdateOperatorSettings() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (formData: FormData) => {
            // Direct server function call - operator context handled internally
            const result = await updateOperatorSettings(formData)
            if (!result.success) {
                throw new Error(result.error || "Failed to update settings")
            }
            return result
        },
        onMutate: async (formData: FormData) => {
            // Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.operatorSettings(activeOperator?.id || null) })

            // Snapshot previous value
            const previousSettings = queryClient.getQueryData<SettingsData>(QUERY_KEYS.operatorSettings(activeOperator?.id || null))

            // Optimistically update with form data
            const optimisticSettings: Partial<SettingsData> = {
                logoUrl: formData.get('logoUrl') as string | null,
                companyName: formData.get('companyName') as string,
                email: formData.get('email') as string,
                salesEmail: formData.get('salesEmail') as string,
                phone: formData.get('phone') as string,
                vatNumber: formData.get('vatNumber') as string,
                registrationNo: formData.get('registrationNo') as string,
                address: formData.get('address') as string,
                addressLine2: (formData.get('addressLine2') as string) || null,
                country: formData.get('country') as string,
                city: formData.get('city') as string,
                postCode: formData.get('postCode') as string,
                depositRequired: formData.get('depositRequired') === 'on',
                depositType: (formData.get('depositType') as 'Percentage' | 'Fixed') || null,
                depositPercentage: formData.get('depositPercentage')
                    ? Number(formData.get('depositPercentage'))
                    : null,
                depositFixedAmount: formData.get('depositFixedAmount')
                    ? Number(formData.get('depositFixedAmount'))
                    : null,

                bankDetails: formData.get('bank_details') as string | null,

                // Keep existing logoUrl unless a new file is being uploaded

            }

            // Update cache with optimistic data
            queryClient.setQueryData<SettingsData>(
                QUERY_KEYS.operatorSettings(activeOperator?.id || null),
                (old) => ({ ...old, ...optimisticSettings } as SettingsData)
            )

            return { previousSettings }
        },
        onError: (error, variables, context) => {
            // Rollback on error
            if (context?.previousSettings) {
                queryClient.setQueryData(QUERY_KEYS.operatorSettings(activeOperator?.id || null), context.previousSettings)
            }

            // Show error message
            const errorMessage = error instanceof Error ? error.message : "Failed to update settings"
            toast.error(errorMessage)
        },
        onSuccess: (data) => {
            // Update cache with server response
            if (data.success && data.data) {
                queryClient.setQueryData(QUERY_KEYS.operatorSettings(activeOperator?.id || null), data.data)
            }

            // Show success message
            toast.success("Settings updated successfully")
        },
        onSettled: () => {
            // Always refetch to ensure cache is in sync
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.operatorSettings(activeOperator?.id || null) })
        },
    })
}

// ✅ Export query keys for external use
export const operatorSettingsKeys = QUERY_KEYS 