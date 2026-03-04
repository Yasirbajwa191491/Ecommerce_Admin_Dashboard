import { AlertTriangleIcon, DollarSignIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

interface VoidInvoiceDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    invoiceNumber: string;
    invoiceId: number;
    hasPayments: boolean;
    totalPaidAmount: number;
    currencySign?: string;
    isLoading?: boolean;
}

export function VoidInvoiceDialog({
    isOpen,
    onClose,
    onConfirm,
    invoiceNumber,
    invoiceId,
    hasPayments,
    totalPaidAmount,
    currencySign = "£",
    isLoading = false
}: VoidInvoiceDialogProps) {
    const [confirmationText, setConfirmationText] = useState("");

    const expectedText = hasPayments ? "VOID WITH PAYMENTS" : "VOID";
    const isConfirmationValid = confirmationText.toUpperCase() === expectedText;

    const handleConfirm = () => {
        if (isConfirmationValid) {
            onConfirm();
            setConfirmationText("");
        }
    };

    const handleClose = () => {
        setConfirmationText("");
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <AlertTriangleIcon className="h-5 w-5 text-red-500" />
                        Void Invoice Confirmation
                    </DialogTitle>
                    <DialogDescription>
                        You are about to void invoice #{invoiceNumber || invoiceId}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {hasPayments && totalPaidAmount > 0 && (
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-2">
                                <DollarSignIcon className="h-4 w-4 text-orange-600" />
                                <span className="font-medium text-orange-800">Payment Warning</span>
                            </div>
                            <p className="text-sm text-orange-700 mb-2">
                                This invoice has <strong>{currencySign}{totalPaidAmount / 100}</strong> in payments.
                            </p>
                            <p className="text-sm text-orange-700">
                                ⚠️ Voiding will mark all payments as "REFUND REQUIRED" - you'll need to manually process refunds to customers.
                            </p>
                        </div>
                    )}

                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <p className="text-sm text-red-700 mb-2">
                            <strong>This action cannot be undone.</strong>
                        </p>
                        <p className="text-sm text-red-600">
                            The invoice will be permanently marked as voided and removed from active invoices.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="confirmation">
                            Type <strong>"{expectedText}"</strong> to confirm:
                        </Label>
                        <Input
                            id="confirmation"
                            value={confirmationText}
                            onChange={(e) => setConfirmationText(e.target.value)}
                            placeholder={expectedText}
                            className="font-mono"
                        />
                    </div>
                </div>

                <DialogFooter className="gap-2">
                    <Button
                        variant="outline"
                        onClick={handleClose}
                        disabled={isLoading}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={handleConfirm}
                        disabled={!isConfirmationValid || isLoading}
                    >
                        {isLoading ? "Voiding..." : "Void Invoice"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
} 