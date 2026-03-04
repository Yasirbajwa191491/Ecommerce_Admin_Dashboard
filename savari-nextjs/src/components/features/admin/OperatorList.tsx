import { Mail, MoreHorizontal, Pencil, Trash2, UploadCloud, Users } from "lucide-react";
import { DateDisplay } from "~/components/ui/date-display";
import { currencyFlags } from "~/constants/geo";
import type { AdminOperator } from "~/hooks/queries/use-admin";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { Skeleton } from "../../ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";

interface OperatorListProps {
    operators: AdminOperator[];
    onViewMembers?: (operatorId: string) => void;
    onEdit?: (operator: AdminOperator) => void;
    onDelete?: (operator: AdminOperator) => void;
    onInvite?: (operatorId: string) => void;
    onImportCustomers?: (operator: AdminOperator) => void;
    onImportJobs?: (operator: AdminOperator) => void;
    loadingRowId?: string | null;
}

export default function OperatorList({ operators, onViewMembers, onEdit, onDelete, onInvite, onImportCustomers, onImportJobs, loadingRowId }: OperatorListProps) {
    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle>Operators</CardTitle>
                        <CardDescription>
                            Manage and view all operators in the system
                        </CardDescription>
                    </div>
                    <div className="text-sm text-muted-foreground">
                        {operators.length} operator{operators.length !== 1 ? 's' : ''}
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Operator</TableHead>
                            <TableHead>Plan</TableHead>
                            <TableHead>Location</TableHead>
                            <TableHead>Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {operators.map((op) => {
                            const isLoading = loadingRowId === op.id;
                            return (
                                <TableRow key={op.id} className={isLoading ? "opacity-50 pointer-events-none" : ""}>
                                    <TableCell>
                                        <div className="space-y-1">
                                            <div className="font-medium">{op.name}</div>
                                            <div className="text-sm text-muted-foreground">
                                                @{op.slug || 'no-slug'}
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={op.plan === 'premium' ? 'default' : 'secondary'}>
                                            {op.plan || 'free'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="space-y-1">
                                            <div className="text-sm">
                                                {op.countryCode ? `${op.countryCode}` : 'Not set'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {op.currency ? `${currencyFlags[op.currency as keyof typeof currencyFlags] ?? ""} ${op.currency}` : 'No currency'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {op.timeZone}
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <DateDisplay
                                            date={op.createdAt}
                                            operatorTimeZone={op.timeZone}
                                            formatString="MMM d, yyyy HH:mm"
                                        />
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {isLoading ? (
                                            <Skeleton className="h-8 w-8 rounded-md ml-auto" />
                                        ) : (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => onEdit?.(op)}>
                                                        <Pencil className="h-4 w-4 mr-2" />
                                                        Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onViewMembers?.(op.id)}>
                                                        <Users className="h-4 w-4 mr-2" />
                                                        View Members
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onInvite?.(op.id)}>
                                                        <Mail className="h-4 w-4 mr-2" />
                                                        Send Invite
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onImportCustomers?.(op)}>
                                                        <UploadCloud className="h-4 w-4 mr-2" />
                                                        Import Customers
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onImportJobs?.(op)}>
                                                        <UploadCloud className="h-4 w-4 mr-2" />
                                                        Import Jobs
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => onDelete?.(op)}
                                                        className="text-destructive"
                                                    >
                                                        <Trash2 className="h-4 w-4 mr-2" />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        )}
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {operators.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8">
                                    <div className="text-muted-foreground">
                                        No operators found. Create your first operator to get started.
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
} 