import { MemberForm } from "~/components/features/user-management/MemberForm";
import { type UserMember } from "~/types/entities/user-management";

interface UserManagementDialogProps {
    formMode: "add" | "edit";
    editMember: UserMember | null;
    isSubmitting: boolean;
    dialogOpen: boolean;
    handleSubmitMember: (values: any) => Promise<void>;
    setDialogOpen: (open: boolean) => void;
}

export function UserManagementDialog({
    formMode,
    editMember,
    isSubmitting,
    dialogOpen,
    handleSubmitMember,
    setDialogOpen
}: UserManagementDialogProps) {
    return (
        <MemberForm
            mode={formMode}
            initialData={editMember ? {
                id: editMember.id,
                firstName: editMember.firstName,
                lastName: editMember.lastName,
                email: editMember.email,
                role: editMember.role,
                status: editMember.status,
                operatorIds: editMember.operatorIds || []
            } : undefined}
            onSubmit={handleSubmitMember}
            onCancel={() => setDialogOpen(false)}
            isSubmitting={isSubmitting}
            isOpen={dialogOpen}
        />
    );
} 