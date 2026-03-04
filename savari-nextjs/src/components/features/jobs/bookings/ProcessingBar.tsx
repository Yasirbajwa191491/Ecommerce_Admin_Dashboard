import { ClockIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';

export default function ProcessingBar() {
    return (
        <div>
            <Alert className="border-yellow-600 bg-yellow-50">
                <ClockIcon className="h-4 w-4 text-yellow-600" />
                <AlertTitle className="text-yellow-800">Processing</AlertTitle>
                <AlertDescription className="text-yellow-700">
                    <p>Your booking is being processed. Please wait for confirmation.</p>
                </AlertDescription>
            </Alert>
        </div>
    );
}