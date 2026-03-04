"use client";

import { Plus } from "lucide-react";
import { DateTime } from "luxon";
import { useState } from "react";
import { type OperatorFormValues } from "~/hooks/forms/use-operator-form";
import {
    useDeleteOperator,
    useOperatorMembers,
    type AdminMember,
    type AdminOperator
} from "~/hooks/queries/use-admin";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../ui/alert-dialog";
import { Button } from "../../ui/button";
import { Dialog } from "../../ui/dialog";
import { Skeleton } from "../../ui/skeleton";
import { ImportCustomersModal } from "../import/import-customers-modal";
import { ImportJobsModal } from "../import/import-jobs-modal";
import { InviteMemberForm } from "./InviteMemberForm";
import { MemberList } from "./MemberList";
import OperatorCreateForm from "./OperatorCreateForm";
import OperatorList from "./OperatorList";

interface OperatorAdminPageClientProps {
    initialOperators: AdminOperator[];
}

function OperatorListSkeleton() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-32" />
                    <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-9 w-32" />
            </div>
            <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between">
                            <div className="space-y-2">
                                <Skeleton className="h-5 w-48" />
                                <Skeleton className="h-4 w-32" />
                            </div>
                            <Skeleton className="h-8 w-8" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function OperatorAdminPageClient({ initialOperators }: OperatorAdminPageClientProps) {
    const [editOperator, setEditOperator] = useState<Partial<OperatorFormValues> & { id?: string } | null>(null);
    const [editOpen, setEditOpen] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [deleteOperatorObj, setDeleteOperatorObj] = useState<AdminOperator | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [loadingRowId, setLoadingRowId] = useState<string | null>(null);
    const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
    const [selectedOperatorId, setSelectedOperatorId] = useState<string | null>(null);
    const [membersDialogOpen, setMembersDialogOpen] = useState(false);
    const [currentMembers, setCurrentMembers] = useState<AdminMember[]>([]);

    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importOperator, setImportOperator] = useState<AdminOperator | null>(null);

    const [importJobsModalOpen, setImportJobsModalOpen] = useState(false);
    const [importJobsOperator, setImportJobsOperator] = useState<AdminOperator | null>(null);

    // Use initial operators from server-side fetch
    const operators = initialOperators.map(op => ({
        ...op,
        plan: op.plan || "free" // Ensure plan is never null for display
    })) as AdminOperator[];

    const deleteOperatorMutation = useDeleteOperator();
    const {
        data: members = [],
        isLoading: membersLoading,
        refetch: refetchMembers
    } = useOperatorMembers(selectedOperatorId || "");

    const handleViewMembers = (operatorId: string) => {
        setSelectedOperatorId(operatorId);
        setMembersDialogOpen(true);
        // Members will be loaded automatically by the hook
    };

    const handleEdit = (op: AdminOperator) => {
        setLoadingRowId(op.id);
        try {
            // Extract time from createdAt if it exists and is valid
            let time = "00:00";
            if (op.createdAt) {
                const dt = DateTime.fromJSDate(op.createdAt);
                if (dt.isValid) {
                    time = dt.toFormat("HH:mm");
                }
            }

            const { createdAt: _createdAt, plan: _plan, ...rest } = op;
            const editOperatorObj = {
                name: rest.name,
                slug: rest.slug || "",
                countryCode: rest.countryCode || "",
                currency: rest.currency || "",
                timeZone: rest.timeZone,
                domain: rest.domain || undefined,
                logo: rest.logo || undefined,
                time,
                id: rest.id,
                // createdAt is intentionally omitted - it should never be editable
            };

            setEditOperator(editOperatorObj);
            setEditOpen(true);
        } finally {
            setLoadingRowId(null);
        }
    };

    const handleDelete = (op: AdminOperator) => {
        setDeleteOperatorObj(op);
        setDeleteDialogOpen(true);
    };

    const handleInvite = (operatorId: string) => {
        setSelectedOperatorId(operatorId);
        setInviteDialogOpen(true);
    };

    const handleImportCustomers = (op: AdminOperator) => {
        setImportOperator(op);
        setImportModalOpen(true);
    };

    const handleImportJobs = (op: AdminOperator) => {
        setImportJobsOperator(op);
        setImportJobsModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!deleteOperatorObj) return;

        try {
            await deleteOperatorMutation.mutateAsync(deleteOperatorObj.id);
            setDeleteDialogOpen(false);
            setDeleteOperatorObj(null);
        } catch (error) {
            // Error is handled by the mutation's onError
        }
    };

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Operators</h1>
                    <p className="text-muted-foreground">
                        Manage transport operators and their settings
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button onClick={() => setCreateOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        New Operator
                    </Button>
                </div>
            </div>

            <OperatorList
                operators={operators}
                onViewMembers={handleViewMembers}
                loadingRowId={loadingRowId}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onInvite={handleInvite}
                onImportCustomers={handleImportCustomers}
                onImportJobs={handleImportJobs}
            />

            {/* Create/Edit Operator Form */}
            <OperatorCreateForm
                operator={editOperator ?? undefined}
                open={editOpen}
                setOpen={setEditOpen}
                onSubmitSuccess={() => {
                    setEditOpen(false);
                    setEditOperator(null);
                }}
                mode="edit"
            />

            <OperatorCreateForm
                open={createOpen}
                setOpen={setCreateOpen}
                onSubmitSuccess={() => setCreateOpen(false)}
                mode="create"
            />

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the operator
                            "{deleteOperatorObj?.name}" and remove all associated data.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDelete}
                            disabled={deleteOperatorMutation.isPending}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {deleteOperatorMutation.isPending ? "Deleting..." : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Invite Member Dialog */}
            <Dialog open={inviteDialogOpen} onOpenChange={(open) => {
                setInviteDialogOpen(open);
                if (!open) {
                    setSelectedOperatorId(null);
                }
            }}>
                {selectedOperatorId && (
                    <InviteMemberForm
                        onClose={() => {
                            setInviteDialogOpen(false);
                            setSelectedOperatorId(null);
                        }}
                        operatorId={selectedOperatorId}
                    />
                )}
            </Dialog>

            {/* Members List Dialog */}
            <MemberList
                members={members}
                isLoading={membersLoading}
                open={membersDialogOpen}
                onOpenChange={(open) => {
                    setMembersDialogOpen(open);
                    if (!open) {
                        setSelectedOperatorId(null);
                    }
                }}
            />

            {/* Import Customers Modal */}
            {importOperator && (
                <ImportCustomersModal
                    open={importModalOpen}
                    onOpenChange={(o) => setImportModalOpen(o)}
                    operatorId={importOperator.id}
                    operatorName={importOperator.name}
                />
            )}

            {/* Import Jobs Modal */}
            {importJobsOperator && (
                <ImportJobsModal
                    open={importJobsModalOpen}
                    onOpenChange={(o) => setImportJobsModalOpen(o)}
                    operatorId={importJobsOperator.id}
                    operatorName={importJobsOperator.name}
                />
            )}
        </div>
    );
} 