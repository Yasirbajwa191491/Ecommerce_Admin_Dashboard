"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { JobImportForm } from "./job-import-form";
import { RecentImportsTable } from "./recent-imports-table";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    operatorId: string;
    operatorName: string;
}

export function ImportJobsModal({ open, onOpenChange, operatorId, operatorName }: Props) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-full max-w-none sm:max-w-[1100px]">
                <DialogHeader>
                    <DialogTitle>Import Jobs for {operatorName}</DialogTitle>
                </DialogHeader>
                <div className="py-4">
                    <JobImportForm fixedOperatorId={operatorId} />
                    <RecentImportsTable type="job" />
                </div>
            </DialogContent>
        </Dialog>
    );
} 