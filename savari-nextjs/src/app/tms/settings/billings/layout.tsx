export default function BillingLayout({ children }: {
    children: React.ReactNode;
}) {
    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Billing Settings</h1>
            {children}
        </div>
    );
}
