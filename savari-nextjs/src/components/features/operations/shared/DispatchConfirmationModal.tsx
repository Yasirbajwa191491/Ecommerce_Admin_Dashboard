"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    errorMessage?: string;
};

export default function DispatchConfirmationModal({
    open,
    onOpenChange,
    onConfirm,
    errorMessage,
}: Props) {
    const isError = !!errorMessage;

    const handleConfirm = () => {
        onConfirm();
        onOpenChange(false); // Close the modal after confirming
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isError ? "Cannot Dispatch Movements" : "Dispatch Movements"}
                    </DialogTitle>
                </DialogHeader>

                {isError ? (
                    <div className="flex items-start gap-2 text-sm text-red-600">
                        <AlertCircle className="h-4 w-4 mt-0.5" />
                        <span>{errorMessage}</span>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        Are you sure you want to dispatch the selected movements? This
                        action cannot be undone.
                    </p>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        {isError ? "Close" : "Cancel"}
                    </Button>
                    {!isError && (
                        <Button onClick={handleConfirm}>Confirm Dispatch</Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}