import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
export default function ConfirmationBar() {


    return (
        <div>
            <Alert className="border-green-600 bg-green-50">
                <AlertCircleIcon />
                <AlertTitle>Confirmed Status</AlertTitle>
                <AlertDescription>
                    {/* <p>This booking has been confirmed by the Customer.</p> */}
                    <p>This booking has been successfully confirmed.</p>
                </AlertDescription>
            </Alert>
        </div>
    )
}