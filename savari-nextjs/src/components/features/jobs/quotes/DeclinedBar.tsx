import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
export default function DeclinedBar() {


    return (
        <div>
            <Alert variant="destructive" className="border-red-600 bg-red-50">
                <AlertCircleIcon />
                <AlertTitle>Declined Status</AlertTitle>
                <AlertDescription>
                    {/* <p>This quote has been declined by the client.</p> */}
                    <p>The quotation request has been declined.</p>
                </AlertDescription>
            </Alert>
        </div>
    )
}