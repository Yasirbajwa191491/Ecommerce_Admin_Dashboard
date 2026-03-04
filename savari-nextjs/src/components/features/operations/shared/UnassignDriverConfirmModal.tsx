// components/modals/UnassignDriverConfirmModal.tsx
"use client";

import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";

interface UnassignDriverConfirmModalProps {
    open: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export default function UnassignDriverConfirmModal({
    open,
    onConfirm,
    onCancel,
}: UnassignDriverConfirmModalProps) {
    return (
        <Dialog open={open} onOpenChange={onCancel}>
            <DialogContent className="sm:max-w-md rounded-lg">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold text-red-600">
                        Confirm Unassign
                    </DialogTitle>
                </DialogHeader>
                <div className="text-sm text-muted-foreground">
                    Unassigning the driver will completely remove all driver details from this movement. Are you sure you want to continue?
                </div>
                <DialogFooter className="gap-2 pt-4">
                    <Button className="cursor-pointer" variant="outline" onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button className="cursor-pointer" variant="destructive" onClick={onConfirm}>
                        Unassign
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
