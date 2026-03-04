"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { CustomerImportForm } from "./customer-import-form";
import { RecentImportsTable } from "./recent-imports-table";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    operatorId: string;
    operatorName: string;
}

export function ImportCustomersModal({ open, onOpenChange, operatorId, operatorName }: Props) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-full max-w-none sm:max-w-[1100px]">
                <DialogHeader>
                    <DialogTitle>Import Customers for {operatorName}</DialogTitle>
                </DialogHeader>
                <div className="py-4">
                    <CustomerImportForm fixedOperatorId={operatorId} />
                    <RecentImportsTable type="customer" />
                </div>
            </DialogContent>
        </Dialog>
    );
} 