import { CustomerImportForm } from "~/components/features/import/customer-import-form";
import { getCustomerImportJobs } from "~/server/data-imports";
import { listOperators } from "~/server/operators";

export const metadata = {
    title: "Import Customers | Admin",
};

export default async function AdminImportPage() {
    const [operators, jobs] = await Promise.all([
        listOperators(),
        getCustomerImportJobs("customer"),
    ]);
    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-semibold">Import Customers</h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
                Upload a CSV / Excel file containing customer data. Large uploads are processed in the background. You can follow job status (queued, processing, completed, failed) on this page.
            </p>
            <CustomerImportForm operators={operators} />

            {jobs.length > 0 && (
                <div className="mt-8">
                    <h2 className="text-lg font-medium mb-2">Recent Imports</h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="border-b">
                                    <th className="px-2 py-1 text-left">File</th>
                                    <th className="px-2 py-1 text-left">Status</th>
                                    <th className="px-2 py-1 text-left">Rows</th>
                                    <th className="px-2 py-1 text-left">Success</th>
                                    <th className="px-2 py-1 text-left">Failed</th>
                                    <th className="px-2 py-1 text-left">Created</th>
                                </tr>
                            </thead>
                            <tbody>
                                {jobs.map(job => (
                                    <tr key={job.id} className="border-b last:border-0">
                                        <td className="px-2 py-1">{job.originalFileName}</td>
                                        <td className="px-2 py-1 capitalize">{job.status}</td>
                                        <td className="px-2 py-1">{job.totalRows ?? '-'}</td>
                                        <td className="px-2 py-1">{job.successCount ?? '-'}</td>
                                        <td className="px-2 py-1">{job.failureCount ?? '-'}</td>
                                        <td className="px-2 py-1">{job.createdAt?.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
} 