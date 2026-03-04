import { PlusCircle } from "lucide-react";
import { Button } from "~/components/ui/button";

interface UserManagementHeaderProps {
    count: number;
    onAddClick: () => void;
}

export function UserManagementHeader({ count, onAddClick }: UserManagementHeaderProps) {
    return (
        <article className="user-management-header flex items-center py-4 justify-between">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">User Management <span className="text-md text-primary font-semibold">({count})</span></h1>
                <p className="text-muted-foreground">
                    Manage your User Management database and track their activity.
                </p>
            </div>
            <Button
                className="text-black cursor-pointer"
                variant="default"
                onClick={onAddClick}
            >
                <PlusCircle className="w-4 h-4 text-white" />
                <span className="ml-2 text-white">Invite New Member</span>
            </Button>
        </article>
    );
} 