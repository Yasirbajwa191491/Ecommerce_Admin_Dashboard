"use client";

import { Download, Info, RotateCcw, Save, Send } from "lucide-react";
import { Button } from "~/components/ui/button";

type Props = {
    hasChanges: boolean;
    loading: boolean;
    onSave?: () => void; // Make onSave optional
    onReset?: () => void;
    onVoid?: () => void;
    onDownloadPDF?: () => void;
    onSendInvoice?: () => void;
    onSaveAndSend?: () => Promise<void>;
    invoiceId?: number;
    isVoided?: boolean; // Add new prop to check if invoice is voided
};

export function UnsavedChangesBar({
    hasChanges,
    loading,
    onSave,
    onReset,
    onVoid,
    onDownloadPDF,
    onSendInvoice,
    onSaveAndSend,
    invoiceId,
    isVoided = false, // Default to false
}: Props) {

    const handleSaveAndSend = async () => {
        // If we have a dedicated handler, use it
        if (onSaveAndSend) {
            await onSaveAndSend();
            return;
        }

        // Otherwise, save first and then redirect
        if (onSave) {
            await onSave();
        }
        if (invoiceId) {
            window.location.href = `/tms/email?type=invoice&id=${invoiceId}`;
        } else if (onSendInvoice) {
            onSendInvoice();
        }
    };

    // If we're showing the simple version (with Reset and Save only)
    if (onReset) {
        return (
            <div className={`sticky bottom-0 left-0 right-0 z-50 w-full flex justify-center mt-8 mb-4`}>
                <div className={`w-fit rounded-lg ${hasChanges && !isVoided ? 'bg-[#EF4444]' : 'bg-black'} p-4 shadow-lg transition-all duration-500 ease-in-out`}>
                    <div className="flex items-center gap-30">
                        <div className="flex items-center text-white">
                            <span className="flex items-center gap-2">
                                <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <line x1="12" y1="8" x2="12" y2="12"></line>
                                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                                </svg>
                                {hasChanges && !isVoided ? "Unsaved changes" : "Invoice Actions"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={onReset}
                                disabled={loading}
                                className="bg-white text-black cursor-pointer hover:bg-gray-100 flex items-center gap-2"
                            >
                                <RotateCcw className="h-4 w-4" />
                                Reset
                            </Button>
                            <Button
                                variant="outline"
                                onClick={onSave}
                                disabled={loading}
                                className="bg-white text-black cursor-pointer hover:bg-gray-100 flex items-center gap-2"
                            >
                                <Save className="h-4 w-4" />
                                Save
                            </Button>
                            <Button
                                variant="outline"
                                onClick={handleSaveAndSend}
                                disabled={loading}
                                className="bg-white text-black cursor-pointer hover:bg-gray-100 flex items-center gap-2"
                            >
                                <Send className="h-4 w-4" />
                                Save and Send
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Otherwise show the full version with all buttons
    return (
        <div className={`sticky bottom-0 left-0 right-0 z-50 w-full flex justify-center mt-8 mb-4`}>
            <div className={`w-fit rounded-xl border border-gray-200 ${hasChanges && !isVoided ? 'bg-[#EF4444]' : 'bg-black'} p-3 shadow-lg transition-all duration-500 ease-in-out`}>
                {hasChanges && !isVoided && (
                    <div className="flex items-center justify-center gap-2 text-sm text-white mb-2">
                        <Info className="h-4 w-4" />
                        <span>Unsaved changes</span>
                    </div>
                )}
                <div className="flex items-center gap-1 p-2 bg-white rounded-xl">
                    {onVoid && (
                        <Button
                            variant="ghost"
                            onClick={onVoid}
                            disabled={loading}
                            className="px-4 py-2 text-sm rounded-none hover:bg-gray-50 border-r border-gray-500 cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                        >
                            Void
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        onClick={onDownloadPDF}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-none px-4 py-2 text-sm hover:bg-gray-50 border-r border-gray-500 cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                        <Download className="h-4 w-4" />
                        Download PDF
                    </Button>
                    {onSave && (
                        <Button
                            variant="ghost"
                            onClick={onSave}
                            disabled={loading}
                            className="flex items-center gap-2 rounded-none px-4 py-2 text-sm hover:bg-gray-50 border-r border-gray-500 cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                        >
                            <Save className="h-4 w-4" />
                            Save
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        onClick={isVoided ? onSendInvoice : (hasChanges ? handleSaveAndSend : onSendInvoice)}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-none px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                        <Send className="h-4 w-4" />
                        {isVoided ? "Send Invoice" : (hasChanges ? "Save and Send" : "Send Invoice")}
                    </Button>
                </div>
            </div>
        </div>
    );
}