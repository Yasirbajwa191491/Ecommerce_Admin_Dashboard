"use client";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Progress } from "~/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { useDataImportJobs } from "~/hooks/queries/use-data-import-jobs";

interface Props { type?: "customer" | "job" }

export function RecentImportsTable({ type = "customer" }: Props) {
    const { data = [] } = useDataImportJobs(type);
    const [errorJobId, setErrorJobId] = useState<string | null>(null);
    const errorJob = data.find((j: any) => j.id === errorJobId);

    return (
        <div className="mt-6">
            <h2 className="text-lg font-medium mb-2">Recent Imports</h2>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>File</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Processed</TableHead>
                        <TableHead>Progress</TableHead>
                        <TableHead>Success</TableHead>
                        <TableHead>Failed</TableHead>
                        <TableHead>Updated</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.map((job: any) => {
                        const percent = job.totalRows ? Math.round((job.processedRows ?? 0) / job.totalRows * 100) : 0;
                        return (
                            <TableRow key={job.id}>
                                <TableCell>{job.originalFileName}</TableCell>
                                <TableCell className="capitalize">{job.status}</TableCell>
                                <TableCell>{job.totalRows ?? '-'}</TableCell>
                                <TableCell>{job.processedRows ?? 0}</TableCell>
                                <TableCell className="w-64">
                                    {job.status === "processing" ? (
                                        <Progress value={percent} className="h-2" />
                                    ) : (
                                        `${job.totalRows ?? 0}`
                                    )}
                                </TableCell>
                                <TableCell>{job.successCount ?? '-'}</TableCell>
                                <TableCell>
                                    {(job.failureCount ?? 0) > 0 ? (
                                        <Button variant="link" className="p-0 text-destructive" onClick={() => setErrorJobId(job.id)}>
                                            {job.failureCount}
                                        </Button>
                                    ) : (
                                        job.failureCount ?? '-'
                                    )}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                    {job.updatedAt ? formatDistanceToNow(new Date(job.updatedAt), { addSuffix: true }) : ''}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                    {data.length === 0 && (
                        <TableRow><TableCell colSpan={8} className="text-center py-4 text-muted-foreground">No imports yet</TableCell></TableRow>
                    )}
                </TableBody>
            </Table>

            {/* Error modal */}
            {errorJob && (
                <Dialog open={!!errorJobId} onOpenChange={() => setErrorJobId(null)}>
                    <DialogContent className="max-w-2xl h-[70vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Errors for {errorJob.originalFileName}</DialogTitle>
                        </DialogHeader>
                        <pre className="whitespace-pre-wrap text-sm mt-4">
                            {JSON.parse(errorJob.errorLog || '[]').map((e: any) => `Row ${e.row}: ${e.error}`).join('\n')}
                        </pre>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
} 