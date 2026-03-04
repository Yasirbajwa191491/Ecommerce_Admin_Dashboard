import { Download, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";

interface DownloadPDFDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onDownload: () => void;
    isDownloading?: boolean;
    title?: string;
    description?: string;
}

export function DownloadPDFDialog({
    isOpen,
    onClose,
    onDownload,
    isDownloading = false,
    title = "Download PDF?",
    description = "Would you like to download the PDF for your records?"
}: DownloadPDFDialogProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Download className="h-5 w-5 text-blue-500" />
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-gray-600">
                        {description}
                    </DialogDescription>
                </DialogHeader>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                        variant="outline"
                        onClick={onClose}
                        disabled={isDownloading}
                        className="flex items-center gap-2"
                    >
                        <X className="h-4 w-4" />
                        No, thanks
                    </Button>
                    <Button
                        onClick={onDownload}
                        disabled={isDownloading}
                        className="flex items-center gap-2"
                    >
                        <Download className="h-4 w-4" />
                        {isDownloading ? "Downloading..." : "Download PDF"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
} 