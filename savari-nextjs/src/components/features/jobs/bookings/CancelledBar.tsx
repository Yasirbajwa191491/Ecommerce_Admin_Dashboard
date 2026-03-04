import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
export default function CancelledBar() {


    return (
        <div>
            <Alert className="border-red-600 bg-red-50">
                <AlertCircleIcon />
                <AlertTitle>Cancelled Status</AlertTitle>
                <AlertDescription>
                    <p>This booking has been cancelled.</p>
                </AlertDescription>
            </Alert>
        </div>
    )
}