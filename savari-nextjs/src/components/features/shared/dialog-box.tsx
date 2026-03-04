// components/shared/SharedDialog.tsx
"use client";

import { type ReactNode, useRef } from "react";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";

type SharedDialogProps = {
    title: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
    onSubmit?: () => void;
    submitLabel?: string;
    isSubmitting?: boolean;
    showCancel?: boolean;
    cancelLabel?: string;
    formId?: string;
    footer?: ReactNode;
    width?: string;
};

export function SharedDialog({
    title,
    open,
    onOpenChange,
    children,
    onSubmit,
    submitLabel = "Submit",
    isSubmitting = false,
    showCancel = true,
    cancelLabel = "Cancel",
    formId,
    footer,
    width,
}: SharedDialogProps) {
    const closeRef = useRef<HTMLButtonElement>(null);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent style={width ? { width } : undefined}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>

                {children}

                <DialogFooter>
                    {footer ? (
                        footer
                    ) : (
                        <>
                            {showCancel && (
                                <DialogClose asChild>
                                    <Button className="cursor-pointer" type="button" variant="outline" ref={closeRef}>
                                        {cancelLabel}
                                    </Button>
                                </DialogClose>
                            )}
                            <Button
                                type={formId ? "submit" : "button"}
                                form={formId}
                                disabled={isSubmitting}
                                onClick={formId ? undefined : onSubmit}
                                className="min-w-[120px] cursor-pointer"
                            >
                                {isSubmitting ? "Saving..." : submitLabel}

                            </Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}