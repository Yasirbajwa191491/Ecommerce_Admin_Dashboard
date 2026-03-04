import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import type { DepositConfigType } from "~/types/forms/business-profile"

type Props = {
    data: DepositConfigType
    onChange: (config: DepositConfigType) => void
    errors?: {
        deposit_percentage?: string
        deposit_fixed_amount?: string
    }
}

export function DepositConfig({ data, onChange, errors }: Props) {
    const handleInputChange = <T extends keyof DepositConfigType>(field: T, value: DepositConfigType[T]) => {
        onChange({
            ...data,
            [field]: value
        })
    }

    const depositRequired = data.deposit_required ? "yes" : "no"

    return (
        <div>
            <hr className="my-8 border-border" />
            <p className="text-base font-medium text-secondary-foreground">Deposit Configuration</p>
            <p className="text-sm text-muted-foreground">
                Configure deposit requirements for future bookings
            </p>

            <div className="flex items-center gap-5 mt-4">
                <p className="text-secondary-foreground">Status of Booking changes to Confirmed when deposit is paid?</p>
                <RadioGroup
                    value={depositRequired}
                    onValueChange={(value) => handleInputChange("deposit_required", value === "yes")}
                    className="flex gap-4"
                >
                    <div className="flex items-center space-x-2">
                        <RadioGroupItem value="yes" id="yes" />
                        <Label htmlFor="yes">Yes</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                        <RadioGroupItem value="no" id="no" />
                        <Label htmlFor="no">No</Label>
                    </div>
                </RadioGroup>
            </div>

            {data.deposit_required && (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 mt-6">
                    <div className="space-y-2">
                        <Label>Deposit Type</Label>
                        <RadioGroup
                            value={data.deposit_type || "percentage"}
                            onValueChange={(value) => handleInputChange("deposit_type", value as "percentage" | "fixed")}
                            className="flex flex-col sm:flex-row gap-2 sm:gap-4"
                        >
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="percentage" id="percentage" />
                                <Label htmlFor="percentage">Percentage</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="fixed" id="fixed" />
                                <Label htmlFor="fixed">Fixed Amount</Label>
                            </div>
                        </RadioGroup>
                    </div>

                    {data.deposit_type === "percentage" ? (
                        <div className="space-y-2 w-full lg:col-span-1">
                            <Label>Deposit Percentage</Label>
                            <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={data.deposit_percentage}
                                onChange={(e) => {
                                    let rawValue = e.target.value;
                                    const regex = /^\d+(\.\d{0,2})?$/;
                                    if (rawValue === '' || regex.test(rawValue)) {
                                        let value = parseFloat(rawValue);
                                        if (isNaN(value)) value = 0;
                                        // Clamp between 0 and 100
                                        value = Math.min(100, Math.max(0, value))
                                        // Round to 2 decimal places to be safe
                                        value = Math.round(value * 100) / 100
                                        handleInputChange("deposit_percentage", value);
                                    }
                                }}
                                placeholder="10"
                                className={errors?.deposit_percentage ? "border-red-500" : ""}
                            />
                            {errors?.deposit_percentage && (
                                <p className="text-sm text-red-500">{errors.deposit_percentage}</p>
                            )}
                            <p className="text-xs text-muted-foreground">Enter 1-100%</p>
                        </div>
                    ) : data.deposit_type === "fixed" ? (
                        <div className="space-y-2 w-full lg:col-span-1">
                            <Label>Fixed Deposit Amount</Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={data.deposit_fixed_amount ?? ""}
                                onChange={(e) => {
                                    const rawValue = e.target.value;
                                    if (rawValue === "") {
                                        handleInputChange("deposit_fixed_amount", undefined);
                                        return;
                                    }
                                    const numberValue = Math.max(0, parseFloat(rawValue));
                                    const roundedValue = parseFloat(numberValue.toFixed(2));

                                    handleInputChange("deposit_fixed_amount", roundedValue);
                                }}
                                placeholder="0.00"
                                className={errors?.deposit_fixed_amount ? "border-red-500" : ""}
                            />
                            {errors?.deposit_fixed_amount && (
                                <p className="text-sm text-red-500">{errors.deposit_fixed_amount}</p>
                            )}
                            <p className="text-xs text-muted-foreground">Enter positive amount</p>
                        </div>
                    ) : null}
                </div>
            )}
        </div>
    )
}