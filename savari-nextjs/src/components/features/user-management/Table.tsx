import { format } from "date-fns";
import { SquarePen } from "lucide-react";
import { useMemo } from "react";
import { DataTable } from "~/components/features/shared/data-table";
import { StatusTabs } from "~/components/features/shared/filter";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { type UserMember } from "~/types/entities/user-management";

interface UserManagementTableProps {
    activeTab: string;
    setActiveTab: (tab: string) => void;
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    isLoading: boolean;
    filteredData: UserMember[];
    paginatedData: UserMember[];
    totalPages: number;
    pagination: { page: number; limit: number };
    handlePageChange: (page: number) => void;
    handlePageSizeChange: (size: number) => void;
    handleEditClick: (member: UserMember) => void;
}

export function UserManagementTable({
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    isLoading,
    filteredData,
    paginatedData,
    totalPages,
    pagination,
    handlePageChange,
    handlePageSizeChange,
    handleEditClick
}: UserManagementTableProps) {
    // Table columns
    const columns = useMemo(() => [
        {
            header: "First Name",
            accessorKey: "firstName",
        },
        {
            header: "Last Name",
            accessorKey: "lastName",
        },
        {
            header: "Email Address",
            accessorKey: "email",
        },
        {
            header: "Role",
            accessorKey: "role",
        },
        {
            header: "Date Joined",
            accessorKey: "dateJoined",
            cell: ({ row }: { row: { getValue: (key: string) => string } }) => {
                const date = row.getValue("dateJoined");
                return date ? new Date(date).toLocaleDateString() : "—";
            }
        },
        {
            header: "Expires At",
            accessorKey: "expiresAt",
            cell: ({ row }: { row: { original: any } }) => {
                const status = row.original.status;
                const expiresAt = row.original.expiresAt;
                return (status === "Pending" && expiresAt) ? format(new Date(expiresAt), "PPP") : "—";
            }
        },
        {
            header: "Invited By",
            accessorKey: "inviter",
            cell: ({ row }: { row: { original: any } }) => {
                const status = row.original.status;
                const inviter = row.original.inviter;
                return (status === "Pending" && inviter) ? inviter : "—";
            }
        },
        {
            header: "Status",
            accessorKey: "status",
            cell: ({ row }: { row: { getValue: (key: string) => string } }) => {
                const status = row.getValue("status");
                return (
                    <Badge
                        variant={
                            status === "Active" ? "default" :
                                status === "Pending" ? "secondary" : "outline"
                        }
                        className={
                            status === "Active" ? "bg-green-100 hover:bg-green-100 text-green-800 border-green-200" :
                                status === "Pending" ? "bg-amber-100 hover:bg-amber-100 text-amber-800 border-amber-200" :
                                    "bg-gray-100 hover:bg-gray-100 text-gray-800 border-gray-200"
                        }
                    >
                        {status}
                    </Badge>
                );
            }
        },
        {
            header: "Action",
            id: "actions",
            cell: ({ row }: { row: { original: UserMember } }) => (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditClick(row.original)}
                    className="text-black cursor-pointer"
                >
                    <SquarePen className="w-4 h-4 text-black" />
                    <span className="text-black">Edit</span>
                </Button>
            ),
        },
    ], [handleEditClick]);

    return (
        <>
            <article className="user-management-filter py-2">
                <StatusTabs
                    value={activeTab}
                    onValueChange={(value) => setActiveTab(value)}
                    onSearch={(term) => setSearchTerm(term)}
                    searchPlaceholder="Search by name or email"
                    additionalTabs={[
                        { value: "pending", label: "Pending" }
                    ]}
                />
            </article>

            <article className="user-management-table py-2">
                {isLoading ? (
                    <div className="w-full border border-gray-200 rounded-md p-1">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {columns.filter(column => {
                                        if ((column.accessorKey === "firstName" || column.accessorKey === "lastName") && activeTab === "pending") {
                                            return false;
                                        }
                                        if ((column.accessorKey === "expiresAt" || column.accessorKey === "inviter") && activeTab !== "pending") {
                                            return false;
                                        }
                                        return true;
                                    }).map((column, index) => (
                                        <TableHead key={index}>
                                            <Skeleton className="h-4 w-[80%]" />
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Array.from({ length: 10 }).map((_, rowIndex) => (
                                    <TableRow key={rowIndex}>
                                        {columns.filter(column => {
                                            if ((column.accessorKey === "firstName" || column.accessorKey === "lastName") && activeTab === "pending") {
                                                return false;
                                            }
                                            if ((column.accessorKey === "expiresAt" || column.accessorKey === "inviter") && activeTab !== "pending") {
                                                return false;
                                            }
                                            return true;
                                        }).map((column, colIndex) => (
                                            <TableCell key={colIndex}>
                                                <Skeleton className="h-4 w-[80%]" />
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                ) : filteredData.length === 0 ? (
                    <div className="w-full h-100 border flex items-center justify-center border-gray-200 rounded-md p-8 text-center">
                        <p className="text-muted-foreground">No users found</p>
                    </div>
                ) : (
                    <DataTable
                        data={paginatedData}
                        columns={columns.filter(column => {
                            if ((column.accessorKey === "firstName" || column.accessorKey === "lastName") && activeTab === "pending") {
                                return false;
                            }
                            if ((column.accessorKey === "expiresAt" || column.accessorKey === "inviter") && activeTab !== "pending") {
                                return false;
                            }
                            return true;
                        }) as any}
                        serverPagination={{
                            pageIndex: pagination.page,
                            pageSize: pagination.limit,
                            pageCount: totalPages,
                            total: filteredData.length,
                            onPageChange: handlePageChange,
                            onPageSizeChange: handlePageSizeChange,
                        }}
                    />
                )}
            </article>
        </>
    );
} 