"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { useForm } from "react-hook-form"
import { z } from "zod"

import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage
} from "~/components/ui/form"

import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot
} from "~/components/ui/input-otp"

const updatePinSchema = z.object({
    newPin: z.string().length(4, "New PIN must be 4 digits"),
    confirmPin: z.string().length(4, "Confirm PIN must be 4 digits"),
}).refine(data => data.newPin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"]
})

type UpdatePinFormValues = z.infer<typeof updatePinSchema>

interface UpdateDriverPinFormProps {
    onSubmit: (values: { newPin: string }) => void | Promise<void>
    formId?: string
    isSubmitting?: boolean
}

export function UpdateDriverPinForm({
    onSubmit,
    formId,
    isSubmitting
}: UpdateDriverPinFormProps) {
    const form = useForm<UpdatePinFormValues>({
        resolver: zodResolver(updatePinSchema),
        defaultValues: {
            newPin: "",
            confirmPin: "",
        }
    })

    const handleSubmit = async (values: UpdatePinFormValues) => {
        await onSubmit({ newPin: values.newPin })
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 py-6" id={formId}>

                {/* New PIN */}
                <FormField
                    control={form.control}
                    name="newPin"
                    render={({ field }) => (
                        <FormItem>
                            <p className="text-sm font-medium">New PIN</p>
                            <FormControl>
                                <InputOTP
                                    maxLength={4}
                                    pattern={REGEXP_ONLY_DIGITS}
                                    value={field.value}
                                    onChange={field.onChange}
                                >
                                    <InputOTPGroup>
                                        <InputOTPSlot className="w-19 h-10" index={0} />
                                        <InputOTPSlot className="w-19 h-10" index={1} />
                                        <InputOTPSlot className="w-19 h-10" index={2} />
                                        <InputOTPSlot className="w-19 h-10" index={3} />
                                    </InputOTPGroup>
                                </InputOTP>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {/* Confirm PIN */}
                <FormField
                    control={form.control}
                    name="confirmPin"
                    render={({ field }) => (
                        <FormItem>
                            <p className="text-sm font-medium">Confirm New PIN</p>
                            <FormControl>
                                <InputOTP
                                    maxLength={4}
                                    pattern={REGEXP_ONLY_DIGITS}
                                    value={field.value}
                                    onChange={field.onChange}
                                >
                                    <InputOTPGroup>
                                        <InputOTPSlot className="w-19 h-10" index={0} />
                                        <InputOTPSlot className="w-19 h-10" index={1} />
                                        <InputOTPSlot className="w-19 h-10" index={2} />
                                        <InputOTPSlot className="w-19 h-10" index={3} />
                                    </InputOTPGroup>
                                </InputOTP>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </form>
        </Form>
    )
}