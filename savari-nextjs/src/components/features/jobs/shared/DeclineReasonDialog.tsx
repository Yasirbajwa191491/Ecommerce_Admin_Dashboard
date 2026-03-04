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
import { useDeclineReasonsByType } from "~/hooks/queries/use-decline-reasons";

interface DeclineReasonDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    type: 'bookings' | 'quotes';
    onConfirm: (reason: string) => void;
    loading?: boolean;
}

export default function DeclineReasonDialog({
    open,
    onOpenChange,
    type,
    onConfirm,
    loading = false,
}: DeclineReasonDialogProps) {
    const [selectedReason, setSelectedReason] = useState("");
    const { data: declineReasons = [], isLoading } = useDeclineReasonsByType(type);

    const handleConfirm = () => {
        if (selectedReason) {
            // Find the reason object by ID and pass the name instead of ID
            const reasonObject = declineReasons.find(reason => reason.id === selectedReason);

            // Always call onConfirm - use reason name if found, otherwise fall back to the ID
            const reasonToPass = reasonObject ? reasonObject.name : selectedReason;
            onConfirm(reasonToPass);

            // Only clear selection after successfully calling onConfirm
            setSelectedReason("");
        }
    };

    const handleOpenChange = (newOpen: boolean) => {
        if (!newOpen) {
            setSelectedReason(""); // Reset selection when closing
        }
        onOpenChange(newOpen);
    };

    // Transform decline reasons for the searchable select
    const reasonItems = declineReasons.map((reason) => ({
        id: reason.id,
        name: reason.name,
    }));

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
                        items={reasonItems}
                        placeholder={`Select a decline reason...`}
                        searchPlaceholder="Search decline reasons..."
                        isLoading={isLoading}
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