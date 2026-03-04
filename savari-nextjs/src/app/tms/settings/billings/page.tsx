"use client";

export default function BillingSettingsPage() {
    return (
        <section>
            <h2 className="text-xl font-semibold mb-4">Billing Overview</h2>

            <div className="space-y-4">
                <div className="p-4 border rounded-lg shadow-sm">
                    <h3 className="font-medium">Plan Details</h3>
                    <p className="text-sm text-muted-foreground">
                        You are currently on the Pro plan. Your next billing date is July 15, 2025.
                    </p>
                </div>

                <div className="p-4 border rounded-lg shadow-sm">
                    <h3 className="font-medium">Payment Method</h3>
                    <p className="text-sm text-muted-foreground">Visa ending in 1234</p>
                </div>

                <div className="p-4 border rounded-lg shadow-sm">
                    <h3 className="font-medium">Invoice History</h3>
                    <p className="text-sm text-muted-foreground">Coming soon…</p>
                </div>
            </div>
        </section>
    );
}
