"use client";

import { Banknote, Building2, Calendar, CreditCard, MinusIcon, Plus, Receipt } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { DatePicker } from "~/components/ui/date-time-picker";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Separator } from "~/components/ui/separator";
import { Textarea } from "~/components/ui/textarea";

interface PaymentFormProps {
    onSubmit: (data: PaymentFormData) => void;
    onCancel: () => void;
    currencySign?: string;
    onSaveAll?: (data: PaymentFormData) => Promise<void>;
}

export interface PaymentFormData {
    date: Date;
    modeOfPayment: "Cash" | "Card" | "Cheque" | "Bank Transfer";
    amount: number;
    notes?: string;
}

export function PaymentForm({ onSubmit, onCancel, currencySign = "", onSaveAll }: PaymentFormProps) {
    const [formData, setFormData] = useState<Omit<PaymentFormData, 'amount'> & { amount: string }>({
        date: new Date(),
        modeOfPayment: "Cash",
        amount: "",
        notes: ""
    });
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (onSaveAll) {
            handleSaveAll();
            return;
        }
        onSubmit({
            ...formData,
            amount: formData.amount ? parseFloat(formData.amount) : 0,
            notes: formData.notes
        });
    };

    const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        if (value === "") {
            setFormData({ ...formData, amount: "" });
            return;
        }
        if (/^\d*\.?\d{0,2}$/.test(value)) {
            setFormData({ ...formData, amount: value });
        }
    };

    const handleSaveAll = async () => {
        if (!onSaveAll) return;
        try {
            setIsSaving(true);
            const paymentData = {
                ...formData,
                amount: formData.amount ? parseFloat(formData.amount) : 0,
                notes: formData.notes
            };
            await onSaveAll(paymentData);
        } catch (error) {
        } finally {
            setIsSaving(false);
        }
    };

    const paymentMethods = [
        { value: "Cash", label: "Cash", icon: Banknote, color: "text-green-600" },
        { value: "Card", label: "Card", icon: CreditCard, color: "text-blue-600" },
        { value: "Cheque", label: "Cheque", icon: Receipt, color: "text-purple-600" },
        { value: "Bank Transfer", label: "Bank Transfer", icon: Building2, color: "text-orange-600" }
    ] as const;

    return (
        <div className="w-full">
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Payment Details Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <Calendar className="h-4 w-4 text-blue-600" />
                            Payment Details
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            {/* Date Field */}
                            <div className="space-y-3">
                                <Label className="text-sm font-medium text-gray-700">Payment Date</Label>
                                <DatePicker
                                    value={formData.date}
                                    onChange={(date) => setFormData({ ...formData, date: date || new Date() })}
                                    className="w-full"
                                />
                            </div>

                            {/* Amount Field */}
                            <div className="space-y-3">
                                <Label htmlFor="amount" className="text-sm font-medium text-gray-700">
                                    Payment Amount
                                </Label>
                                <div className="relative">
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                                        {currencySign}
                                    </div>
                                    <Input
                                        id="amount"
                                        type="text"
                                        value={formData.amount}
                                        onChange={handleAmountChange}
                                        className="pl-8 h-11 text-base font-medium"
                                        placeholder="0.00"
                                        required
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Payment Method Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <CreditCard className="h-4 w-4 text-blue-600" />
                            Payment Method
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <RadioGroup
                            value={formData.modeOfPayment}
                            onValueChange={(value) =>
                                setFormData({
                                    ...formData,
                                    modeOfPayment: value as PaymentFormData["modeOfPayment"]
                                })
                            }
                            className="grid grid-cols-4 gap-3"
                        >
                            {paymentMethods.map((method) => {
                                const IconComponent = method.icon;
                                return (
                                    <div
                                        key={method.value}
                                        className={`
                                            relative rounded-lg border-2 p-3 cursor-pointer transition-all duration-200 hover:shadow-sm
                                            ${formData.modeOfPayment === method.value
                                                ? 'border-blue-500 bg-blue-50 shadow-sm'
                                                : 'border-gray-200 hover:border-gray-300'
                                            }
                                        `}
                                    >
                                        <RadioGroupItem
                                            value={method.value}
                                            id={method.value.toLowerCase().replace(" ", "-")}
                                            className="absolute top-3 right-3"
                                        />
                                        <Label
                                            htmlFor={method.value.toLowerCase().replace(" ", "-")}
                                            className="cursor-pointer flex flex-col items-center gap-1.5"
                                        >
                                            <IconComponent className={`h-4 w-4 ${method.color}`} />
                                            <span className="text-xs font-medium text-gray-900 text-center">
                                                {method.label}
                                            </span>
                                        </Label>
                                    </div>
                                );
                            })}
                        </RadioGroup>
                    </CardContent>
                </Card>

                {/* Notes Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <Receipt className="h-4 w-4 text-blue-600" />
                            Additional Notes
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Add any additional notes about this payment (optional)"
                            rows={3}
                            className="resize-none"
                        />
                        <p className="text-xs text-gray-500 mt-2">
                            These notes will be saved with the payment record for future reference.
                        </p>
                    </CardContent>
                </Card>

                <Separator />

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        className="px-6"
                    >
                        Cancel
                    </Button>
                    {onSaveAll ? (
                        <Button
                            type="button"
                            onClick={handleSaveAll}
                            disabled={isSaving || !formData.amount}
                            className="px-6 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                        >
                            {isSaving ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Plus className="h-4 w-4 mr-2" />
                                    Add Payment
                                </>
                            )}
                        </Button>
                    ) : (
                        <Button
                            type="submit"
                            disabled={!formData.amount}
                            className="px-6 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            Add Payment
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}

export interface RefundFormData {
    date: Date;
    modeOfPayment: "Cash" | "Card" | "Cheque" | "Bank Transfer";
    amount: number;
    reason: string;
    notes?: string;
}

export function RefundForm({ onSubmit, onCancel, currencySign = "", onSaveAll }: {
    onSubmit: (data: RefundFormData) => void;
    onCancel: () => void;
    currencySign?: string;
    onSaveAll?: (data: RefundFormData) => Promise<void>;
}) {
    const [formData, setFormData] = useState<Omit<RefundFormData, 'amount'> & { amount: string }>({
        date: new Date(),
        modeOfPayment: "Cash",
        amount: "",
        reason: "",
        notes: ""
    });


    const [isSaving, setIsSaving] = useState(false);

    // const handleSubmit = (e: React.FormEvent) => {
    //     e.preventDefault();
    //     onSubmit({
    //         ...formData,
    //         amount: formData.amount ? parseFloat(formData.amount) : 0,
    //     });
    // };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (onSaveAll) {
            handleSaveAll();
            return;
        }
        onSubmit({
            ...formData,
            amount: formData.amount ? parseFloat(formData.amount) : 0,
        });
    };


    const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        if (value === "") {
            setFormData({ ...formData, amount: "" });
            return;
        }
        if (/^\d*\.?\d{0,2}$/.test(value)) {
            setFormData({ ...formData, amount: value });
        }
    };

    const handleSaveAll = async () => {
        if (!onSaveAll) return;
        try {
            setIsSaving(true);
            const refundData = {
                ...formData,
                amount: formData.amount ? parseFloat(formData.amount) : 0,
            };
            await onSaveAll(undefined, refundData);
        } catch (error) {
        } finally {
            setIsSaving(false);
        }
    };


    const paymentMethods = [
        { value: "Cash", label: "Cash", icon: Banknote, color: "text-green-600" },
        { value: "Card", label: "Card", icon: CreditCard, color: "text-blue-600" },
        { value: "Cheque", label: "Cheque", icon: Receipt, color: "text-purple-600" },
        { value: "Bank Transfer", label: "Bank Transfer", icon: Building2, color: "text-orange-600" }
    ] as const;

    return (
        <div className="w-full">
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Important Notice */}
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                    <div className="flex items-start gap-3">
                        <div className="text-amber-600 mt-0.5">
                            ⚠️
                        </div>
                        <div>
                            <h3 className="font-medium text-amber-800 mb-1">Manual Processing Required</h3>
                            <p className="text-sm text-amber-700">
                                This will record the refund in the system only. No money will be automatically transferred.
                                You must process the actual refund manually through your payment system.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Refund Details Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <Calendar className="h-4 w-4 text-red-600" />
                            Refund Details
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            {/* Date Field */}
                            <div className="space-y-3">
                                <Label className="text-sm font-medium text-gray-700">Refund Date</Label>
                                <DatePicker
                                    value={formData.date}
                                    onChange={(date) => setFormData({ ...formData, date: date || new Date() })}
                                    className="w-full"
                                />
                            </div>

                            {/* Amount Field */}
                            <div className="space-y-3">
                                <Label htmlFor="refund-amount" className="text-sm font-medium text-gray-700">
                                    Refund Amount
                                </Label>
                                <div className="relative">
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                                        {currencySign}
                                    </div>
                                    <Input
                                        id="refund-amount"
                                        type="text"
                                        value={formData.amount}
                                        onChange={handleAmountChange}
                                        className="pl-8 h-11 text-base font-medium border-red-200 focus:border-red-400"
                                        placeholder="0.00"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Reason Field - Full Width */}
                        <div className="space-y-3">
                            <Label htmlFor="reason" className="text-sm font-medium text-gray-700">
                                Refund Reason *
                            </Label>
                            <Input
                                id="reason"
                                type="text"
                                value={formData.reason}
                                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                                className="h-11 text-base"
                                placeholder="e.g., Cancelled booking, Overcharge correction"
                                required
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Refund Method Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <CreditCard className="h-4 w-4 text-red-600" />
                            Refund Method
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <RadioGroup
                            value={formData.modeOfPayment}
                            onValueChange={(value) =>
                                setFormData({
                                    ...formData,
                                    modeOfPayment: value as RefundFormData["modeOfPayment"]
                                })
                            }
                            className="grid grid-cols-4 gap-3"
                        >
                            {paymentMethods.map((method) => {
                                const IconComponent = method.icon;
                                return (
                                    <div
                                        key={method.value}
                                        className={`
                                            relative rounded-lg border-2 p-3 cursor-pointer transition-all duration-200 hover:shadow-sm
                                            ${formData.modeOfPayment === method.value
                                                ? 'border-red-500 bg-red-50 shadow-sm'
                                                : 'border-gray-200 hover:border-gray-300'
                                            }
                                        `}
                                    >
                                        <RadioGroupItem
                                            value={method.value}
                                            id={`refund-${method.value.toLowerCase().replace(" ", "-")}`}
                                            className="absolute top-3 right-3"
                                        />
                                        <Label
                                            htmlFor={`refund-${method.value.toLowerCase().replace(" ", "-")}`}
                                            className="cursor-pointer flex flex-col items-center gap-1.5"
                                        >
                                            <IconComponent className={`h-4 w-4 ${method.color}`} />
                                            <span className="text-xs font-medium text-gray-900 text-center">
                                                {method.label}
                                            </span>
                                        </Label>
                                    </div>
                                );
                            })}
                        </RadioGroup>
                    </CardContent>
                </Card>

                {/* Notes Card */}
                <Card className="shadow-sm border-gray-200">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base font-medium text-gray-700">
                            <Receipt className="h-4 w-4 text-red-600" />
                            Additional Notes
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Textarea
                            id="refund-notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Add any additional notes about this refund (optional)"
                            rows={3}
                            className="resize-none"
                        />
                        <p className="text-xs text-gray-500 mt-2">
                            These notes will be saved with the refund record for future reference.
                        </p>
                    </CardContent>
                </Card>

                <Separator />

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        className="px-6"
                    >
                        Cancel
                    </Button>
                    {onSaveAll ? (
                        <Button
                            type="button"
                            onClick={handleSaveAll}
                            disabled={isSaving || !formData.amount || !formData.reason.trim()}
                            className="px-6 bg-red-600 hover:bg-red-700 text-white shadow-sm"
                        >
                            {isSaving ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <MinusIcon className="h-4 w-4 mr-2" />
                                    Add Refund
                                </>
                            )}
                        </Button>
                    ) : (
                        <Button
                            type="submit"
                            disabled={!formData.amount || !formData.reason.trim()}
                            className="px-6 bg-red-600 hover:bg-red-700 text-white shadow-sm"
                        >
                            <MinusIcon className="h-4 w-4 mr-2" />
                            Add Refund
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}