"use client";

import { Info, Loader2, RotateCcw, Save, Send } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

type Props = {
    hasChanges: boolean;
    loadingForSave: boolean;
    loadingForSend: boolean;
    onReset: () => void;
    onSave: () => void;
    onSaveAndSend: () => void;
    shouldShake?: boolean;
    // Add props to handle invoice sync issues
    hasInvoiceSyncIssue?: boolean;
    syncIssueMessage?: string;
};

export default function UnsavedChangesFloatingBar({
    hasChanges,
    loadingForSave,
    loadingForSend,
    onReset,
    onSave,
    onSaveAndSend,
    shouldShake = false,
    hasInvoiceSyncIssue = false,
    syncIssueMessage,
}: Props) {
    if (!hasChanges) return null;

    // Reset should always be enabled (even during sync issues)
    const resetDisabled = loadingForSave || loadingForSend;
    // Save and Send buttons are disabled during sync issues
    const saveDisabled = loadingForSave || loadingForSend || hasInvoiceSyncIssue;

    return (
        <div className={cn(
            "fixed bottom-4 left-[calc(1/2*100%+120px)] z-50 flex w-full max-w-lg -translate-x-1/2 transform items-center justify-between rounded-lg border border-gray-200 bg-[#EF4444] p-4 shadow-lg",
            shouldShake && "animate-shake"
        )}>
            <div className="flex items-center gap-2 text-sm text-gray-50">
                <Info className="h-4 w-4 text-gray-50" />
                <span>{hasInvoiceSyncIssue && syncIssueMessage ? syncIssueMessage : "Unsaved changes"}</span>
            </div>
            <div className="flex items-center bg-white rounded-md divide-x divide-[#E5E5E5] overflow-hidden">
                <Button
                    variant="ghost"
                    onClick={onReset}
                    disabled={resetDisabled}
                    className="h-9 px-3 rounded-none gap-2 hover:bg-gray-50 text-gray-900 cursor-pointer disabled:cursor-not-allowed"
                >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                </Button>
                <Button
                    variant="ghost"
                    onClick={onSave}
                    disabled={saveDisabled}
                    className="h-9 px-3 rounded-none gap-2 hover:bg-gray-50 text-gray-900 cursor-pointer disabled:cursor-not-allowed"
                >
                    {loadingForSave ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Saving...</span>
                        </>
                    ) : (
                        <>
                            <Save className="h-4 w-4" />
                            <span>Save</span>
                        </>
                    )}
                </Button>
                <Button
                    variant="ghost"
                    onClick={onSaveAndSend}
                    disabled={saveDisabled}
                    className="h-9 px-3 rounded-none gap-2 hover:bg-gray-50 text-gray-900 cursor-pointer disabled:cursor-not-allowed"
                >
                    {loadingForSend ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Sending...</span>
                        </>
                    ) : (
                        <>
                            <Send className="h-4 w-4" />
                            <span>Save & Send</span>
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
} 