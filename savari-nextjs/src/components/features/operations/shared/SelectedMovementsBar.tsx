"use client";

import {
    ArrowDownToLine,
    Check,
    CheckCheck,
    EllipsisVertical,
    ExternalLink,
    Info,
    Loader2,
    MinusCircle,
    X
} from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select";
import { Separator } from "~/components/ui/separator";
import { cn } from "~/lib/utils";
import type { Job } from "~/types/job";
import DispatchConfirmationModal from "./DispatchConfirmationModal";

type Props = {
    selectedCount: number;
    selectedMovements: Job[];
    loading?: boolean;
    onAllocate: (type: "allocate_driver" | "allocate_vehicle") => void;
    onDownloadPdf: () => void;
    shouldShake?: boolean;
    onDispatch: () => void;
    onAccept: () => void;
    onReset: () => void;
    onComplete: () => void;
    onIncomplete: () => void;
    isGeneratingPdf?: boolean;
    errorMessage?: string;
};

export function SelectedMovementsBar({
    selectedCount,
    loading = false,
    onReset,
    onDispatch,
    onAccept,
    onAllocate,
    onDownloadPdf,
    onComplete,
    onIncomplete,
    shouldShake = false,
    isGeneratingPdf = false,
    errorMessage,
    selectedMovements,
}: Props) {
    // Use selectedMovements length if selectedCount is not provided or is 0
    const actualSelectedCount = selectedCount || selectedMovements?.length || 0;
    if (actualSelectedCount === 0) return null;
    const [showDispatchConfirm, setShowDispatchConfirm] = useState(false);
    const [menuValue, setMenuValue] = useState<string>("");
    const [allocateValue, setAllocateValue] = useState<string>("");

    const handleMenuChange = (val: string) => {
        if (val === "accept") {
            onAccept();
        } else if (val === "complete") {
            onComplete();
        } else if (val === "incomplete") {
            onIncomplete();
        } else if (val === "download") {
            onDownloadPdf();
        }
        // Reset the select value to allow reselection
        setMenuValue("");
    };

    const handleAllocateChange = (val: string) => {
        onAllocate(val as "allocate_driver" | "allocate_vehicle");
        // Reset the select value to allow reselection
        setAllocateValue("");
    };

    return (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex justify-center w-full px-4">
            <div
                className={cn(
                    "flex w-full max-w-2xl items-center justify-between rounded-lg border border-gray-200 bg-[#EF4444] p-4 shadow-lg",
                    shouldShake && "animate-shake"
                )}
            >
                <div className="flex items-center gap-2 text-sm text-white">
                    <Info className="h-4 w-4" />
                    <span>Selected {actualSelectedCount} jobs</span>
                </div>

                <div className="flex flex-wrap items-center bg-white rounded-md overflow-hidden">
                    <Select value={menuValue} onValueChange={handleMenuChange}>
                        <SelectTrigger className="h-9 border-none focus:ring-0 focus:ring-offset-0 cursor-pointer hover:bg-gray-100 rounded-none">
                            <EllipsisVertical />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="accept">
                                <Check className="mr-2 h-4 w-4" />
                                Accept
                            </SelectItem>
                            <SelectItem value="complete">
                                <CheckCheck className="mr-2 h-4 w-4" />
                                Mark as Complete
                            </SelectItem>
                            <SelectItem value="incomplete">
                                <X className="mr-2 h-4 w-4" />
                                Mark as Incomplete
                            </SelectItem>
                            <SelectItem value="download" disabled={isGeneratingPdf}>
                                {isGeneratingPdf ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <ArrowDownToLine className="mr-2 h-4 w-4" />
                                )}
                                Download Work Tickets
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <Separator orientation="vertical" className="!h-10 bg-gray-300" />

                    <Button
                        variant="ghost"
                        className="gap-1 h-9 text-black rounded-none cursor-pointer"
                        onClick={onReset}
                        disabled={loading}
                    >
                        <MinusCircle className="h-4 w-4" />
                        Reset
                    </Button>

                    <Separator orientation="vertical" className="!h-10 bg-gray-300" />

                    {/* ✅ Dispatch */}
                    <Button
                        variant="ghost"
                        className="gap-1 h-9 text-black rounded-none cursor-pointer"
                        disabled={loading || actualSelectedCount === 0}
                        onClick={() => setShowDispatchConfirm(true)}
                    >
                        <ExternalLink className="h-4 w-4" />
                        Dispatch
                    </Button>

                    <Separator orientation="vertical" className="!h-10 bg-gray-300" />

                    <Select value={allocateValue} onValueChange={handleAllocateChange}>
                        <SelectTrigger className="w-[105px] !text-black !font-medium h-9 border-none focus:ring-0 focus:ring-offset-0 cursor-pointer hover:bg-gray-100 rounded-none">
                            <SelectValue placeholder="Allocate" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="allocate_driver">Allocate Driver</SelectItem>
                            <SelectItem value="allocate_vehicle">Allocate Vehicle</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* ✅ Modal with validation */}
            <DispatchConfirmationModal
                open={showDispatchConfirm}
                onOpenChange={setShowDispatchConfirm}
                onConfirm={onDispatch}
                errorMessage={errorMessage}
            />
        </div>
    );
}