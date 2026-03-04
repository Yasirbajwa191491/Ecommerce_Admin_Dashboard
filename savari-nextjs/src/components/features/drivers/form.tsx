"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { useEffect, useMemo } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { CountryCombobox } from "~/components/ui/country-combobox"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage
} from "~/components/ui/form"

import { Input } from "~/components/ui/input"
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot
} from "~/components/ui/input-otp"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select"
import { COUNTRIES } from "~/constants/Data"
import { useOperatorSettings } from "~/hooks/queries/use-operator-settings"

// Base schema for common fields
const baseDriverFormSchema = z.object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().optional(),
    phoneNumber: z.string()
        .optional()
        .refine(value => !value || /^[0-9+() -]+$/.test(value), {
            message: "Phone number must be a valid phone number",
        }),
    email: z.string().min(1, "Email is required").email("Invalid email format"),
    addressLine1: z.string().optional(),
    addressLine2: z.string().optional(),
    city: z.string().optional(),
    postcode: z.string()
        .optional()
        .refine(value => !value || /^[a-zA-Z0-9 ]+$/.test(value), {
            message: "Postcode should contain only letters, numbers, and spaces",
        }),
    country: z.string().optional(),
    status: z.enum(["Active", "Inactive"]).default("Active"),
})

// Schema for adding drivers (with PIN validation)
const addDriverFormSchema = baseDriverFormSchema.extend({
    pin: z.string().length(4, "PIN must be 4 digits").regex(/^\d+$/, "PIN must be numeric"),
    confirmPin: z.string().length(4, "Confirm PIN must be 4 digits"),
}).refine((data) => data.pin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"],
})

// Schema for editing drivers (without PIN validation)
const editDriverFormSchema = baseDriverFormSchema.extend({
    pin: z.string().optional(),
    confirmPin: z.string().optional(),
})

// Define the type for our form values
export type DriverFormValues = z.infer<typeof addDriverFormSchema>

// Define props for our reusable form component
interface DriverFormProps {
    defaultValues?: Partial<DriverFormValues>
    onSubmit: (values: DriverFormValues) => void | Promise<void>
    isSubmitting?: boolean
    readOnly?: boolean
    isEditMode?: boolean
    formId?: string
}

export function DriverForm({
    defaultValues,
    onSubmit,
    isSubmitting = false,
    readOnly = false,
    isEditMode = false,
    formId
}: DriverFormProps) {
    // Fetch operator settings for default company info
    const { data: operatorSettings } = useOperatorSettings()

    // Generate PIN once and memoize it for new drivers
    const generatedPin = useMemo(() => {
        if (!isEditMode && !defaultValues?.pin) {
            return Math.floor(1000 + Math.random() * 9000).toString()
        }
        return defaultValues?.pin || ""
    }, [isEditMode, defaultValues?.pin])

    // Set default values with operator settings (only country)
    const formDefaults = {
        firstName: "",
        lastName: "",
        phoneNumber: "",
        email: "",
        pin: generatedPin,
        confirmPin: generatedPin,
        addressLine1: "",
        addressLine2: "",
        city: "",
        postcode: "",
        country: "",
        status: "Active" as const,
        ...defaultValues
    }

    // Choose the appropriate schema based on edit mode
    const schema = isEditMode ? editDriverFormSchema : addDriverFormSchema

    // Initialize the form with react-hook-form and zod resolver
    const form = useForm<DriverFormValues>({
        resolver: zodResolver(schema) as any,
        defaultValues: formDefaults,
    })

    // Update country field when operator settings load (only for new drivers, not edits)
    useEffect(() => {
        if (operatorSettings?.country && !isEditMode && !defaultValues?.country) {
            form.setValue("country", operatorSettings.country)
        }
    }, [operatorSettings?.country, form, isEditMode, defaultValues?.country])

    // Convert COUNTRIES to ComboboxOption format
    const countryOptions = COUNTRIES.map(country => ({
        value: country.name,
        label: country.name
    }))

    // Handle form submission
    const handleSubmit = async (values: DriverFormValues) => {
        try {
            await onSubmit(values)
            // Optional: Reset form after successful submission
            // form.reset()
        } catch (error) {
        }
    }

    return (
        <div className="space-y-6 max-w-4xl max-h-[60vh] overflow-y-auto overflow-x-hidden">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6" id={formId}>
                    {/* Personal Info */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Personal Information</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                                {/* First Name */}
                                <FormField
                                    control={form.control}
                                    name="firstName"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">First Name *</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter First Name"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                {/* Last Name */}
                                <FormField
                                    control={form.control}
                                    name="lastName"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">Last Name</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Last Name"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                                {/* Phone Number */}
                                <FormField
                                    control={form.control}
                                    name="phoneNumber"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">Phone Number</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Phone Number"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                    onChange={(e) => {
                                                        // Allow only numbers and common phone symbols
                                                        const value = e.target.value;
                                                        if (value === '' || /^[0-9+() -]+$/.test(value)) {
                                                            field.onChange(value);
                                                        }
                                                    }}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                {/* Email */}
                                <FormField
                                    control={form.control}
                                    name="email"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">Email *</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Email"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            {/* PIN fields - only show when not in edit mode */}
                            {!isEditMode && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {/* Pin Code */}
                                    <FormField
                                        control={form.control}
                                        name="pin"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col gap-1">
                                                <p className="text-sm font-medium">Pin</p>
                                                <FormControl>
                                                    <InputOTP
                                                        maxLength={4}
                                                        pattern={REGEXP_ONLY_DIGITS}
                                                        value={field.value}
                                                        onChange={field.onChange}
                                                        disabled={readOnly}
                                                    >
                                                        <InputOTPGroup>
                                                            {[0, 1, 2, 3].map(i => (
                                                                <InputOTPSlot className="w-[49px] h-10" index={i} key={i} />
                                                            ))}
                                                        </InputOTPGroup>
                                                    </InputOTP>
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    {/* Confirm Pin */}
                                    <FormField
                                        control={form.control}
                                        name="confirmPin"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col gap-1">
                                                <p className="text-sm font-medium">Confirm Pin</p>
                                                <FormControl>
                                                    <InputOTP
                                                        maxLength={4}
                                                        pattern={REGEXP_ONLY_DIGITS}
                                                        value={field.value}
                                                        onChange={field.onChange}
                                                        disabled={readOnly}
                                                    >
                                                        <InputOTPGroup>
                                                            {[0, 1, 2, 3].map(i => (
                                                                <InputOTPSlot className="w-[49px] h-10" index={i} key={i} />
                                                            ))}
                                                        </InputOTPGroup>
                                                    </InputOTP>
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Address Info */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Address Information</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {/* Address Fields */}
                            <div>
                                <FormField

                                    control={form.control}
                                    name="addressLine1"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1 mb-4">
                                            <p className="text-sm font-medium">Address Line 1</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Address Line 1"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="addressLine2"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1 mb-4">
                                            <p className="text-sm font-medium">Address Line 2</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Address Line 2"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                                {/* City */}
                                <FormField
                                    control={form.control}
                                    name="city"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1 ">
                                            <p className="text-sm font-medium ">City</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter City"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                {/* Postcode */}
                                <FormField
                                    control={form.control}
                                    name="postcode"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">Postcode</p>
                                            <FormControl>
                                                <Input
                                                    placeholder="Enter Postcode"
                                                    {...field}
                                                    readOnly={readOnly}
                                                    disabled={readOnly}
                                                    className={readOnly ? "!opacity-100" : ""}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        if (value === '' || /^[a-zA-Z0-9 ]*$/.test(value)) {
                                                            field.onChange(value);
                                                        }
                                                    }}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-1 gap-2">
                                {/* Country */}
                                <FormField
                                    control={form.control}
                                    name="country"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-col gap-1">
                                            <p className="text-sm font-medium">Country</p>
                                            <FormControl>
                                                <CountryCombobox
                                                    value={field.value || ""}
                                                    onChange={field.onChange}
                                                    options={countryOptions}
                                                    className="w-full"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </CardContent>
                    </Card>


                    {/* Status Toggle */}
                    <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                            <FormItem className="flex flex-col gap-1">
                                <p className="text-sm font-medium">Status</p>
                                <FormControl>
                                    <Select
                                        onValueChange={field.onChange}
                                        defaultValue={field.value}
                                        disabled={readOnly}
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Active">Active</SelectItem>
                                            <SelectItem value="Inactive">Inactive</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </form>
            </Form>
        </div>
    )
}