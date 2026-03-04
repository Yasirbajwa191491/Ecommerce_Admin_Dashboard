"use client";

import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";

export default function InvoiceEditSkeleton() {
    return (
        <section className="animate-pulse">
            {/* Invoice header with ID and number */}
            <div className="border rounded-md p-6 mb-6 bg-slate-100 flex flex-col sm:flex-row justify-center items-center gap-4">
                <Skeleton className="h-8 w-48 bg-slate-300" />
                <div className="flex items-center gap-2">
                    <Skeleton className="h-6 w-24 bg-slate-300" />
                    <Skeleton className="w-3 h-3 rounded-full bg-slate-300" />
                </div>
            </div>

            {/* Main content */}
            <div className="w-full">
                {/* Customer Information Card */}
                <Card className="shadow-sm mb-6">
                    <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Skeleton className="h-5 w-5 bg-slate-300" />
                                <Skeleton className="h-5 w-48 bg-slate-300" />
                            </CardTitle>
                            <Skeleton className="h-9 w-32 bg-slate-300" />
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Business Name */}
                        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                            <Skeleton className="h-4 w-20 bg-slate-300 mb-1" />
                            <Skeleton className="h-6 w-64 bg-slate-300" />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Customer Name Fields */}
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24 bg-slate-300" />
                                <Skeleton className="h-12 w-full bg-slate-200" />
                            </div>

                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24 bg-slate-300" />
                                <Skeleton className="h-12 w-full bg-slate-200" />
                            </div>

                            {/* Contact Information */}
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24 bg-slate-300" />
                                <Skeleton className="h-12 w-full bg-slate-200" />
                            </div>

                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24 bg-slate-300" />
                                <Skeleton className="h-12 w-full bg-slate-200" />
                            </div>
                        </div>

                        {/* Address Information */}
                        <div className="space-y-4">
                            <div className="w-full flex items-center justify-between p-3 rounded-lg bg-gray-50">
                                <div className="flex items-center gap-2">
                                    <Skeleton className="h-4 w-4 bg-slate-300" />
                                    <Skeleton className="h-4 w-20 bg-slate-300" />
                                </div>
                                <Skeleton className="h-4 w-4 bg-slate-300" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Invoice Details and Payment Terms - Side by Side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                    {/* Invoice Details Card */}
                    <Card className="shadow-sm">
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Skeleton className="h-5 w-5 bg-slate-300" />
                                <Skeleton className="h-5 w-32 bg-slate-300" />
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 gap-6">
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-32 bg-slate-300" />
                                    <Skeleton className="h-10 w-full bg-slate-200" />
                                </div>

                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-32 bg-slate-300" />
                                    <Skeleton className="h-10 w-full bg-slate-200" />
                                    <Skeleton className="h-4 w-24 bg-slate-300 mt-1" />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-24 bg-slate-300" />
                                    <Skeleton className="h-11 w-full bg-slate-200" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Payment Terms Card */}
                    <Card className="shadow-sm">
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Skeleton className="h-5 w-5 bg-slate-300" />
                                <Skeleton className="h-5 w-32 bg-slate-300" />
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="space-y-4">
                                <div className="flex items-start space-x-4 p-4 border rounded-lg bg-blue-50/50">
                                    <Skeleton className="h-5 w-5 bg-slate-300 mt-1" />
                                    <div className="flex-1 space-y-2">
                                        <Skeleton className="h-4 w-32 bg-slate-300" />
                                        <Skeleton className="h-3 w-48 bg-slate-300" />
                                    </div>
                                </div>

                                <div className="ml-8 space-y-2">
                                    <Skeleton className="h-4 w-32 bg-slate-300" />
                                    <Skeleton className="h-10 w-full bg-slate-200" />
                                    <Skeleton className="h-4 w-48 bg-slate-300 mt-1" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Invoice Items Table */}
                <Card className="mt-6 shadow-sm">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Skeleton className="h-5 w-5 rounded-full bg-slate-300" />
                            <Skeleton className="h-5 w-32 bg-slate-300" />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="rounded-lg overflow-hidden border border-gray-200">
                            <Table className="table-fixed">
                                <TableHeader className="bg-gradient-to-r from-gray-50 to-gray-100">
                                    <TableRow className="border-b border-gray-200">
                                        <TableHead className="border-r w-[120px]">
                                            <div className="flex items-center gap-2">
                                                <Skeleton className="h-4 w-4 bg-slate-300" />
                                                <Skeleton className="h-4 w-16 bg-slate-300" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="border-r w-[300px]">
                                            <div className="flex items-center gap-2">
                                                <Skeleton className="h-4 w-4 bg-slate-300" />
                                                <Skeleton className="h-4 w-24 bg-slate-300" />
                                            </div>
                                        </TableHead>
                                        <TableHead className="border-r w-[250px]">
                                            <Skeleton className="h-4 w-24 bg-slate-300" />
                                        </TableHead>
                                        <TableHead className="border-r w-[50px]">
                                            <Skeleton className="h-4 w-12 bg-slate-300" />
                                        </TableHead>
                                        <TableHead className="border-r w-[80px]">
                                            <Skeleton className="h-4 w-16 bg-slate-300" />
                                        </TableHead>
                                        <TableHead className="border-r w-[50px]">
                                            <Skeleton className="h-4 w-12 bg-slate-300" />
                                        </TableHead>
                                        <TableHead className="w-[80px]">
                                            <div className="flex items-center gap-2">
                                                <Skeleton className="h-4 w-4 bg-slate-300" />
                                                <Skeleton className="h-4 w-16 bg-slate-300" />
                                            </div>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className="bg-white">
                                    {[...Array(3)].map((_, i) => (
                                        <TableRow
                                            key={i}
                                            className={`border-b border-gray-100 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'}`}
                                        >
                                            <TableCell className="border-r w-[120px]">
                                                <div className="flex flex-col gap-1">
                                                    <Skeleton className="h-4 w-16 bg-slate-200" />
                                                    <Skeleton className="h-3 w-24 bg-slate-200" />
                                                </div>
                                            </TableCell>
                                            <TableCell className="border-r w-[300px]">
                                                <div className="py-2">
                                                    <Skeleton className="h-12 w-full bg-slate-200" />
                                                </div>
                                            </TableCell>
                                            <TableCell className="border-r w-[250px]">
                                                <Skeleton className="h-9 w-full bg-slate-200" />
                                            </TableCell>
                                            <TableCell className="border-r w-[50px]">
                                                <Skeleton className="h-9 w-full bg-slate-200" />
                                            </TableCell>
                                            <TableCell className="border-r w-[80px]">
                                                <Skeleton className="h-4 w-12 bg-slate-200" />
                                            </TableCell>
                                            <TableCell className="border-r w-[50px]">
                                                <Skeleton className="h-4 w-8 bg-slate-200" />
                                            </TableCell>
                                            <TableCell className="w-[80px]">
                                                <Skeleton className="h-4 w-12 bg-slate-200" />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                {/* Invoice Notes */}
                <Card className="mt-8 shadow-sm">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Skeleton className="h-5 w-5 bg-slate-300" />
                            <Skeleton className="h-5 w-32 bg-slate-300" />
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="w-full h-32 bg-slate-200" />
                        <Skeleton className="h-3 w-64 bg-slate-300 mt-2" />
                    </CardContent>
                </Card>

                {/* Invoice Total */}
                <div className="mt-8 mb-12 flex justify-end">
                    <Card className="w-[600px] shadow-lg border-0 bg-gradient-to-br from-slate-50 to-white">
                        <CardHeader className="pb-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
                            <CardTitle className="flex items-center gap-2 text-xl font-bold text-gray-800">
                                <Skeleton className="h-6 w-6 bg-slate-300" />
                                <Skeleton className="h-6 w-48 bg-slate-300" />
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="space-y-4">
                                {[...Array(5)].map((_, i) => (
                                    <div key={i} className="flex justify-between p-4 rounded-lg bg-slate-100">
                                        <Skeleton className="h-4 w-48 bg-slate-300" />
                                        <Skeleton className="h-4 w-24 bg-slate-300" />
                                    </div>
                                ))}

                                {/* Action Buttons */}
                                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                                    <Skeleton className="h-10 w-32 bg-slate-300" />
                                    <Skeleton className="h-10 w-32 bg-slate-300" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </section>
    );
}