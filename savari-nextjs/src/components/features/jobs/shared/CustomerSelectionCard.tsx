import { CustomerCombobox } from "~/components/features/shared/CustomerCombobox";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";

interface Props {
    customerId: string;
    onChange: (value: string) => void;
    onAddNewCustomer: (email?: string) => void;
}

export default function CustomerSelectionCard({
    customerId,
    onChange,
    onAddNewCustomer
}: Props) {
    return (
        <article className="pr-4">
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Select Customer</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        <Label htmlFor="business">Customer *</Label>
                        <CustomerCombobox
                            value={customerId}
                            onChange={onChange}
                            onAddNewCustomer={onAddNewCustomer}
                        />
                    </div>
                </CardContent>
            </Card>
        </article>
    );
}