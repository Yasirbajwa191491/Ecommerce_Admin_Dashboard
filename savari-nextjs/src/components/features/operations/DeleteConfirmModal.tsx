import { useState } from "react";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "~/components/ui/dialog";

type DeleteConfirmModalProps = {
    trigger: React.ReactNode;
    onConfirm: () => void;
    entityType?: string;
};

export default function DeleteConfirmModal({
    trigger,
    onConfirm,
    entityType = "item",
}: DeleteConfirmModalProps) {
    const [open, setOpen] = useState(false);

    const handleConfirm = () => {
        onConfirm();
        setOpen(false);
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Confirm Deletion</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground mb-4">
                    Are you sure you want to delete this {entityType}? This action cannot be undone.
                </p>
                <DialogFooter className="flex justify-end gap-2">
                    <Button className="cursor-pointer" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button className="cursor-pointer" variant="destructive" onClick={handleConfirm}>
                        Delete
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
