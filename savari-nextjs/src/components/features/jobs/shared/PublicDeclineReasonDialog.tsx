"use client";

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
import { SearchableSelect } from "~/components/ui/searchable-select";
import type { DeclineReason } from "~/hooks";


interface PublicDeclineReasonDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    type: 'bookings' | 'quotes';
    onConfirm: (reason: string) => void;
    loading?: boolean;
    declineReasons: DeclineReason[];
}

export function PublicDeclineReasonDialog({
    open,
    onOpenChange,
    type,
    onConfirm,
    loading = false,
    declineReasons = [],
}: PublicDeclineReasonDialogProps) {
    const [selectedReason, setSelectedReason] = useState("");

    const handleConfirm = () => {
        if (selectedReason) {
            const reasonObject = declineReasons.find(reason => reason.id === selectedReason);

            const reasonToPass = reasonObject ? reasonObject.name : selectedReason;
            onConfirm(reasonToPass);

            setSelectedReason("");
        }
    };

    const handleOpenChange = (newOpen: boolean) => {
        if (!newOpen) {
            setSelectedReason(""); // Reset selection when closing
        }
        onOpenChange(newOpen);
    };

    const jobTypeText = type === 'quotes' ? 'quote' : 'booking';

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Cancel {jobTypeText}</DialogTitle>
                    <DialogDescription>
                        Please select a reason for cancelling this {jobTypeText}.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <SearchableSelect
                        value={selectedReason}
                        onChange={setSelectedReason}
                        items={declineReasons.map(reason => ({
                            id: reason.id,
                            name: reason.name,
                        }))}
                        placeholder={`Select a decline reason...`}
                        searchPlaceholder="Search decline reasons..."
                        isLoading={loading}
                        className="w-full"
                    />
                </div>

                <DialogFooter className="flex justify-end gap-2">
                    <Button
                        variant="outline"
                        onClick={() => handleOpenChange(false)}
                        disabled={loading}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        disabled={!selectedReason || loading}
                        className="bg-red-600 hover:bg-red-700 text-white"
                    >
                        {loading ? "Processing..." : `Cancel ${jobTypeText}`}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};