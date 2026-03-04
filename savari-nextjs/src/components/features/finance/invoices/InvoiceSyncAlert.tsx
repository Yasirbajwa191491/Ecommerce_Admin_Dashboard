import { AlertTriangleIcon, LoaderIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import {
    useCreateAdditionalInvoice
} from "~/hooks/queries/use-invoice-sync";
import { cn } from "~/lib/utils";
import type { InvoiceSyncStatus } from "~/server/invoice-sync";

interface InvoiceSyncAlertProps {
    syncStatus: InvoiceSyncStatus;
    jobId: number;
    currencySign?: string;
    onSyncResolved?: () => void;
}

export function InvoiceSyncAlert({
    syncStatus,
    jobId,
    currencySign = "£",
    onSyncResolved
}: InvoiceSyncAlertProps) {
    const createAdditionalMutation = useCreateAdditionalInvoice();
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);
    const [isVoidAndRecreating, setIsVoidAndRecreating] = useState(false);

    // Don't show alert if in sync or no active invoice
    if (syncStatus.inSync || syncStatus.activeInvoiceCount === 0) {
        return null;
    }

    const handleVoidAndRecreateClick = () => {
        setShowConfirmDialog(true);
    };

    const handleConfirmVoidAndRecreate = async () => {
        if (syncStatus.activeInvoiceCount === 0) return;

        try {
            setIsVoidAndRecreating(true);

            // Use direct API call instead of hook
            const response = await fetch("/api/void-and-recreate-invoice", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    jobId,
                    oldInvoiceId: 1 // TODO: Get actual invoice ID from sync status
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to void and recreate invoice");
            }

            const result = await response.json();

            if (result.success) {
                toast.success("Invoice voided and recreated successfully", {
                    description: `New invoice created with ID: ${result.newInvoiceId}`,
                });

                setShowConfirmDialog(false);
                onSyncResolved?.();
            } else {
                toast.error("Failed to void and recreate invoice", {
                    description: result.error || "Unknown error occurred",
                });
            }
        } catch (error) {
            console.error("Failed to void and recreate invoice:", error);
            toast.error("Failed to void and recreate invoice", {
                description: error instanceof Error ? error.message : "Unknown error occurred",
            });
        } finally {
            setIsVoidAndRecreating(false);
        }
    };

    const handleCreateAdditional = async () => {
        if (syncStatus.activeInvoiceCount === 0) return;

        await createAdditionalMutation.mutateAsync({
            jobId,
            originalInvoiceId: 1, // TODO: Get actual invoice ID from sync status
        });

        onSyncResolved?.();
    };

    const isLoading = isVoidAndRecreating || createAdditionalMutation.isPending;

    return (
        <>
            <Alert className={cn(
                "border-2 shadow-md",
                syncStatus.canVoidAndRecreate
                    ? "border-orange-200 bg-orange-50"
                    : "border-blue-200 bg-blue-50"
            )}>
                <AlertTriangleIcon className="h-4 w-4" />
                <AlertDescription>
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">
                                    Invoice sync required
                                </span>
                                <Badge variant={syncStatus.canVoidAndRecreate ? "secondary" : "outline"}>
                                    {syncStatus.hasBeenSent
                                        ? "Sent"
                                        : syncStatus.hasBeenPaid
                                            ? "Paid"
                                            : "Draft"}
                                </Badge>
                            </div>
                            <span className="text-xs text-muted-foreground">
                                Difference: {currencySign}{syncStatus.totalDifference.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex gap-2">
                            {syncStatus.canVoidAndRecreate ? (
                                // Safe to void - not sent and not paid
                                <Button
                                    onClick={handleVoidAndRecreateClick}
                                    disabled={isLoading}
                                    size="sm"
                                    variant="outline"
                                    className="border-orange-300 text-orange-700 hover:bg-orange-50"
                                >
                                    {isVoidAndRecreating ? "Processing..." : "Void & Recreate"}
                                </Button>
                            ) : syncStatus.requiresAdditionalInvoice ? (
                                // Must create additional - invoice sent or paid
                                <Button
                                    onClick={handleCreateAdditional}
                                    disabled={isLoading}
                                    size="sm"
                                    variant="outline"
                                    className="border-blue-300 text-blue-700 hover:bg-blue-50"
                                >
                                    {createAdditionalMutation.isPending ? "Processing..." : "Create Additional Invoice"}
                                </Button>
                            ) : null}
                        </div>

                        {(syncStatus.hasBeenSent || syncStatus.hasBeenPaid) && (
                            <p className="text-xs text-muted-foreground">
                                {syncStatus.hasBeenSent && syncStatus.hasBeenPaid
                                    ? "Invoice has been sent and paid - additional invoice required"
                                    : syncStatus.hasBeenSent
                                        ? "Invoice has been sent - additional invoice required"
                                        : "Invoice has been paid - additional invoice required"}
                            </p>
                        )}
                    </div>
                </AlertDescription>
            </Alert>

            {/* Confirmation Dialog */}
            <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm Invoice Recreation</DialogTitle>
                        <DialogDescription>
                            You are about to void the current invoice and create a new one with updated pricing.

                            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <div className="text-sm space-y-1">
                                    <div className="flex justify-between">
                                        <span>Current Invoice Total:</span>
                                        <span className="font-medium">{currencySign}{(syncStatus.invoiceTotal).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>New Booking Total:</span>
                                        <span className="font-medium">{currencySign}{syncStatus.bookingTotal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-amber-300 pt-1 font-medium">
                                        <span>Difference:</span>
                                        <span className={syncStatus.bookingTotal > syncStatus.invoiceTotal ? "text-green-600" : "text-red-600"}>
                                            {currencySign}{Math.abs(syncStatus.bookingTotal - syncStatus.invoiceTotal).toFixed(2)}
                                            {syncStatus.bookingTotal > syncStatus.invoiceTotal ? " increase" : " decrease"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {syncStatus.hasBeenPaid && (
                                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                                    <p className="text-sm text-red-700">
                                        <strong>Warning:</strong> This invoice has received payments.
                                        Voiding will require manual reconciliation of existing payments.
                                    </p>
                                </div>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setShowConfirmDialog(false)}
                            disabled={isVoidAndRecreating}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleConfirmVoidAndRecreate}
                            disabled={isVoidAndRecreating}
                            className="bg-orange-600 hover:bg-orange-700"
                        >
                            {isVoidAndRecreating ? (
                                <>
                                    <LoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                                    Recreating...
                                </>
                            ) : (
                                "Confirm Recreation"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
} 