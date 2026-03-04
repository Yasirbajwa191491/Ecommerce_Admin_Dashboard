// components/AcceptDeclineButtons.tsx
"use client";

import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import type { DeclineReason } from '~/hooks';
import { updateJobStatusPublic, updatePublicJobDeclineReason } from '~/server/jobs';
import { PublicDeclineReasonDialog } from '../shared/PublicDeclineReasonDialog';

export function AcceptDeclineButtons({
    operatorId,
    jobId,
    onStatusChange,
    type,
    declineReasons
}: {
    operatorId: string;
    jobId: number;
    onStatusChange: () => void;
    type: 'Booking' | 'Quote';
    declineReasons: DeclineReason[];
}) {
    const [isRejectOpen, setIsRejectOpen] = useState(false);
    const [isAcceptOpen, setIsAcceptOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const [declineDialogOpen, setDeclineDialogOpen] = useState(false);



    async function handleDeclineWithReason(reason: string) {
        try {
            setIsLoading(true);
            const result = await updateJobStatusPublic(
                operatorId,
                jobId,
                "Declined",
                "Cancelled",
                "Quote",
                true // ✅ Customer action - send notification emails
            );
            const declineResult = await updatePublicJobDeclineReason(operatorId, jobId, "quote", reason);

            if (declineResult.success) {
                toast.success("Quote declined successfully");
                onStatusChange();
            } else {
                toast.error(declineResult.error || "Failed to decline quote");
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Failed to decline the quote";
            toast.error(errorMessage);
        } finally {
            setIsLoading(false);
            setDeclineDialogOpen(false);
        }
    }


    const handleAccept = async () => {
        try {
            setIsLoading(true);
            const result = await updateJobStatusPublic(
                operatorId,
                jobId,
                "Open",
                "New",
                'Booking',
                true // ✅ Customer action - send notification emails
            );

            if (result.success) {
                toast.success(`${type} accepted successfully`);
                onStatusChange();
            } else {
                toast.error(result.error || `Failed to confirm ${type.toLowerCase()}`);
            }
        } catch (error) {
            toast.error(`An error occurred while confirming the ${type.toLowerCase()}`);
        } finally {
            setIsLoading(false);
            setIsAcceptOpen(false);
        }
    };

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50  shadow-lg py-4">
            <div className="flex justify-center">
                <div className="flex border-x-14 border-y-10 border-black rounded-2xl overflow-hidden">


                    <div className="flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] text-[#171717] cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => setDeclineDialogOpen(true)}>
                        <X className="h-5 w-5" />
                        <span className="text-sm font-medium">Decline</span>
                    </div>

                    <div className="border-r border-[#E5E5E5]"></div>

                    <AlertDialog open={isAcceptOpen} onOpenChange={setIsAcceptOpen}>
                        <AlertDialogTrigger asChild>
                            <div className="flex items-center gap-2 px-4 py-2 bg-[#22C55E] text-gray-100 cursor-pointer hover:bg-green-600 transition-colors">
                                <Check className="h-5 w-5" />
                                <span className="text-sm font-medium">Accept</span>
                            </div>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="max-w-md">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-lg font-semibold">
                                    Accept {type}
                                </AlertDialogTitle>
                                <AlertDialogDescription className="text-gray-600">
                                    Are you sure you want to accept this {type.toLowerCase()}? This will confirm the appointment.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
                                <Button
                                    disabled={isLoading}
                                    onClick={handleAccept}
                                    className="bg-[#22C55E] hover:bg-green-600"
                                >
                                    {isLoading ? "Accepting..." : "Accept"}
                                </Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>


            <PublicDeclineReasonDialog
                open={declineDialogOpen}
                onOpenChange={setDeclineDialogOpen}
                type="quotes"
                onConfirm={handleDeclineWithReason}
                declineReasons={declineReasons}
                loading={isLoading}
            />
        </div>
    );
}