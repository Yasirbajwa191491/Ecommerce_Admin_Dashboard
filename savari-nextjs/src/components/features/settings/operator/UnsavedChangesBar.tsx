"use client";

import { Info, Loader2, RotateCcw, Save } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

type Props = {
    hasChanges: boolean;
    loading: boolean;
    onSave: () => void;
    onReset: () => void;
    shouldShake?: boolean;
};

export function UnsavedChangesBar({
    hasChanges,
    loading,
    onSave,
    onReset,
    shouldShake = false,
}: Props) {
    if (!hasChanges) return null;

    return (
        <div className={cn(
            "fixed bottom-4 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 transform items-center justify-between rounded-lg border border-gray-200 bg-[#EF4444] p-4 shadow-lg",
            shouldShake && "animate-shake"
        )}>
            <div className="flex items-center gap-2 text-sm text-gray-50">
                <Info className="h-4 w-4 text-gray-50" />
                <span>Unsaved changes</span>
            </div>
            <div className="flex items-center bg-white rounded-md divide-x divide-[#E5E5E5] overflow-hidden">
                <Button
                    variant="ghost"
                    onClick={onReset}
                    disabled={loading}
                    className="h-9 px-4 rounded-none gap-2 hover:bg-gray-50 text-gray-900 cursor-pointer"
                >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                </Button>
                <Button
                    variant="ghost"
                    onClick={onSave}
                    disabled={loading}
                    className="h-9 px-4 rounded-none gap-2 hover:bg-gray-50 text-gray-900 cursor-pointer"
                >
                    {loading ? (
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
            </div>
        </div>
    );
}