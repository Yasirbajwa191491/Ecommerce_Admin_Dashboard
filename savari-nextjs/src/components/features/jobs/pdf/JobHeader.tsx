import { DateDisplay } from "~/components/ui/date-display";
import type { TransformedJob } from "~/lib/validations/jobs";
import type { SettingsData } from "~/lib/validations/operator-settings";

const DetailItem = ({ label, value, icon }: { label: string; value: string | null | undefined; icon?: string }) => (
    <div className="flex items-center justify-between py-2">
        <div className="flex items-center space-x-2">
            {icon && <span className="text-gray-400">{icon}</span>}
            <span className="text-sm font-medium text-gray-600">{label}</span>
        </div>
        <span className="text-sm font-semibold text-gray-900 text-right">{value || 'N/A'}</span>
    </div>
);

interface QuotationHeaderProps {
    job: TransformedJob,
    business: any,
    operator?: SettingsData,
}

export const QuotationHeader = ({ job, business, operator }: QuotationHeaderProps) => {

    const formattedDate = new Date(job.createdAt).toLocaleDateString();
    const customerName = job.customer
        ? `${job.customer.firstName} ${job.customer.lastName || ''}`.trim()
        : 'N/A';

    const formattedAddress = operator ? [
        operator.address,
        operator.city,
        operator.postCode,
        operator.country
    ].filter(Boolean).join(', ') : null;

    const CUSTOMER_INFO = [
        { label: "Name", value: customerName, icon: "👤" },
        { label: "Business", value: business?.name || "N/A", icon: "🏢" },
        { label: "Phone", value: job.customer?.phone, icon: "📞" },
        { label: "Email", value: job.customer?.email, icon: "✉️" },
        { label: "Customer Ref", value: job.customerReference || "N/A", icon: "📋" },
    ];

    const OPERATOR_INFO = [
        { label: "Address", value: formattedAddress, icon: "📍" },
        { label: "Phone", value: operator?.phone, icon: "📞" },
        { label: "Registration Number", value: operator?.registrationNo, icon: "📋" },
        { label: "VAT Number", value: operator?.vatNumber, icon: "🧾" },
        { label: "Email", value: operator?.email, icon: "✉️" },
    ];

    return (
        <div className="p-6">
            {/* Centered Logo Section */}
            <div className="flex flex-col items-center justify-center mb-8">
                {operator?.logoUrl ? (
                    <img
                        src={operator.logoUrl}
                        alt={operator.companyName || 'Company logo'}
                        className="h-32 w-32 object-contain rounded-lg bg-gray-50 p-2 mb-4"
                        onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.onerror = null;
                            target.style.display = 'none';

                            const fallback = document.createElement('div');
                            fallback.className =
                                'h-32 w-32 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center text-4xl font-semibold mb-4';
                            fallback.textContent = operator?.companyName?.charAt(0).toUpperCase() || 'O';

                            target.parentNode?.insertBefore(fallback, target.nextSibling);
                        }}
                    />
                ) : (
                    <div className="h-32 w-32 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center text-4xl font-semibold mb-4">
                        {operator?.companyName?.charAt(0).toUpperCase() || 'O'}
                    </div>
                )}
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">{operator?.companyName || 'Company Name'}</h2>
                    <div className="bg-gray-100 rounded-lg px-4 py-2">
                        <p className="text-sm font-medium text-gray-600">Issue Date</p>
                        <p className="text-lg font-semibold text-gray-900">
                            <DateDisplay date={job.jobDate} operatorTimeZone="Europe/London" format="dd/MM/yyyy" />
                        </p>
                    </div>
                </div>
            </div>

            {/* Main Info Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Company Details */}
                <div className="bg-blue-50 rounded-xl p-4">
                    <div className="flex items-center space-x-2 mb-4">
                        <span className="text-lg">🏢</span>
                        <h3 className="text-base font-semibold text-gray-900">Company Details</h3>
                    </div>
                    <div className="space-y-1">
                        {OPERATOR_INFO.map((item, index) => (
                            <DetailItem
                                key={index}
                                label={item.label}
                                value={item.value}
                                icon={item.icon}
                            />
                        ))}
                    </div>
                </div>

                {/* Customer Details */}
                <div className="bg-gray-50 rounded-xl p-4">
                    <div className="flex items-center space-x-2 mb-4">
                        <span className="text-lg">👤</span>
                        <h3 className="text-base font-semibold text-gray-900">Customer Details</h3>
                    </div>
                    <div className="space-y-1">
                        {CUSTOMER_INFO.map((item, index) => (
                            <DetailItem
                                key={index}
                                label={item.label}
                                value={item.value}
                                icon={item.icon}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};