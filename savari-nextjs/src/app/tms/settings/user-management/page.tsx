"use client"
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserManagementDialog } from "~/components/features/user-management/Dialog";
import { UserManagementHeader } from "~/components/features/user-management/Header";
import { UserManagementTable } from "~/components/features/user-management/Table";
import { useAuth } from "~/components/providers/auth-provider";
import { Dialog } from "~/components/ui/dialog";
import { useInvitations, useManuallyActivateInvitation, useSendInvitation, useUpdateUserName, useUpdateUserOperators, useUpdateUserPassword, useUpdateUserRole, useUpdateUserStatus } from "~/hooks";
import { useActiveOperator, useMemberRole } from "~/hooks/queries/use-auth";
import { useMembers } from "~/hooks/queries/use-members";
import { type Invitation, type Member, type UserMember } from "~/types/entities/user-management";

// Use types from the user-management.ts file
type ExtendedMember = Member;
type ExtendedInvitation = Invitation & { operatorIds?: string[] };

function UserManagementPage() {
    // Get query client for cache updates
    const queryClient = useQueryClient();
    const router = useRouter();

    // State management - MOVE ALL HOOKS TO THE TOP BEFORE ANY CONDITIONALS
    const [activeTab, setActiveTab] = useState("active");
    const [searchTerm, setSearchTerm] = useState("");
    const [dialogOpen, setDialogOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editMember, setEditMember] = useState<UserMember | null>(null);
    const [formMode, setFormMode] = useState<"add" | "edit">("add");
    const [data, setData] = useState<UserMember[]>([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
    });

    // Get user role and check access
    const { user: userData, isLoading: isUserLoading } = useAuth();
    const memberRoleData = useMemberRole();
    const activeOperator = useActiveOperator();

    // Check if user can access this page
    const allowedRoles = ['admin', 'owner', 'savari_admin'];
    const userRole = userData?.role?.toLowerCase();
    const memberRole = memberRoleData?.data?.role?.toLowerCase();
    const canAccess = allowedRoles.includes(userRole || '') || allowedRoles.includes(memberRole || '');
    const isAuthLoading = isUserLoading || memberRoleData.isLoading;

    // useEffect for redirection
    useEffect(() => {
        // Only redirect if user doesn't have access AND auth data has finished loading
        if (!isAuthLoading && !canAccess) {
            router.push('/tms/dashboard');
        }
    }, [canAccess, isAuthLoading, router]);

    // Query parameters
    const queryParams = useMemo(() => ({
        status: activeTab,
        search: searchTerm || undefined,
    }), [activeTab, searchTerm]);

    // Define query keys for cache manipulation
    const membersQueryKey = ["members", activeOperator?.id, queryParams.status, queryParams.search];
    const invitationsQueryKey = ["invitations", activeOperator?.id, queryParams.status, queryParams.search];

    // Fetch data
    const { mutateAsync: sendInvitation, isPending: isSendingInvitation } = useSendInvitation();
    const { data: invitations, isLoading: isLoadingInvitations } = useInvitations(queryParams);
    const { data: members, isLoading: isLoadingMembers } = useMembers(queryParams);
    const isLoading = isLoadingInvitations || isLoadingMembers;

    // Mutations
    const { mutateAsync: updateName } = useUpdateUserName();
    const { mutateAsync: updatePassword } = useUpdateUserPassword();
    const { mutateAsync: updateRole } = useUpdateUserRole();
    const { mutateAsync: updateOperators } = useUpdateUserOperators();
    const { mutateAsync: activateInvitation } = useManuallyActivateInvitation();
    const { mutateAsync: updateStatus } = useUpdateUserStatus();

    // Transform members data
    const membersList = useMemo(() => {
        return members?.map(member => {
            const nameParts = member.name?.split(' ') || ['', ''];
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';
            const operatorIds = (member as ExtendedMember).operatorIds || [];
            const formattedRole = member.role ? member.role.toLowerCase() : "member";
            const status = member.status === "active" ? "Active" :
                member.status === "inactive" ? "Inactive" : "Active";

            return {
                id: member.id,
                firstName,
                lastName,
                email: member.email,
                role: formattedRole,
                status,
                dateJoined: member.createdAt ? new Date(member.createdAt).toISOString().split('T')[0] : "",
                lastActive: "",
                operatorIds,
            };
        }) || [];
    }, [members]);

    // Transform invitations data
    const invitationMembers = useMemo(() => {
        return invitations?.map(invite => ({
            id: invite.id,
            firstName: "",
            lastName: "",
            email: invite.email,
            role: invite.role ? invite.role.toLowerCase() : "member",
            status: invite.status === "pending" ? "Pending" :
                invite.status === "accepted" ? "Active" :
                    invite.status === "rejected" || invite.status === "expired" ? "Inactive" : "Pending",
            dateJoined: invite.createdAt ? new Date(invite.createdAt).toISOString().split('T')[0] : "",
            lastActive: "",
            expiresAt: invite.expiresAt ? new Date(invite.expiresAt) : undefined,
            inviter: invite.inviter?.name || "",
            operatorIds: invite.operatorId ? [invite.operatorId] : [],
        })) || [];
    }, [invitations]);

    // Combine and filter data with deduplication
    const combinedData = useMemo(() => {
        // Create a map to track unique IDs
        const uniqueItems = new Map();

        // Process all data sources in order of priority
        [...membersList, ...invitationMembers, ...data].forEach(item => {
            if (item.id) {
                uniqueItems.set(item.id, item);
            }
        });

        // Convert map values back to array
        return Array.from(uniqueItems.values());
    }, [membersList, invitationMembers, data]);

    const filteredData = useMemo(() => {
        // Filter out the currently logged-in user
        return combinedData
            .filter(item => {
                // Remove current user from the list
                if (userData?.email && item.email === userData.email) return false;

                // Apply the tab filters
                if (activeTab === "active" && item.status === "Active") return true;
                if (activeTab === "inactive" && item.status === "Inactive") return true;
                if (activeTab === "pending" && item.status === "Pending") return true;
                return false;
            })
            // Sort by date joined (newest first)
            .sort((a, b) => {
                const dateA = a.dateJoined ? new Date(a.dateJoined).getTime() : 0;
                const dateB = b.dateJoined ? new Date(b.dateJoined).getTime() : 0;
                return dateB - dateA; // Descending order (newest first)
            });
    }, [combinedData, activeTab, userData?.email]);

    // Pagination
    const startIndex = (pagination.page - 1) * pagination.limit;
    const endIndex = startIndex + pagination.limit;
    const paginatedData = useMemo(() => filteredData.slice(startIndex, endIndex),
        [filteredData, startIndex, endIndex]);
    const totalPages = Math.ceil(filteredData.length / pagination.limit);

    // Cache management functions
    const updateLocalCache = useCallback((updatedMember: UserMember) => {
        const memberStatus = updatedMember.status || "Active";
        const dbStatus = memberStatus.toLowerCase();

        // Update members cache for the current tab
        queryClient.setQueryData(membersQueryKey, (oldData: Member[] | undefined) => {
            if (!oldData) return oldData;
            return oldData.map(member => {
                if (member.id === updatedMember.id) {
                    const fullName = `${updatedMember.firstName} ${updatedMember.lastName}`.trim();
                    return {
                        ...member,
                        name: fullName,
                        email: updatedMember.email,
                        role: updatedMember.role,
                        status: dbStatus
                    };
                }
                return member;
            });
        });

        // Update other tab caches
        const statusTabs = ["active", "inactive", "pending"];
        statusTabs.forEach(tabStatus => {
            const tabQueryKey = ["members", activeOperator?.id, tabStatus, searchTerm || undefined];
            const targetStatus = tabStatus === "active" ? "active" :
                tabStatus === "inactive" ? "inactive" : "pending";

            // If the updated member's status matches this tab's status, add/update it in this tab's cache
            if (dbStatus === targetStatus) {
                queryClient.setQueryData(tabQueryKey, (oldData: Member[] | undefined) => {
                    if (!oldData) return [updatedMember as unknown as Member];

                    // Check if member already exists in this tab's cache
                    const memberExists = oldData.some(m => m.id === updatedMember.id);

                    if (memberExists) {
                        // Update existing member
                        return oldData.map(m => m.id === updatedMember.id ? {
                            ...m,
                            name: `${updatedMember.firstName} ${updatedMember.lastName}`.trim(),
                            email: updatedMember.email,
                            role: updatedMember.role.toLowerCase(),
                            status: dbStatus
                        } : m);
                    } else {
                        // Add member to this tab's cache
                        return [...oldData, {
                            id: updatedMember.id,
                            name: `${updatedMember.firstName} ${updatedMember.lastName}`.trim(),
                            email: updatedMember.email,
                            role: updatedMember.role.toLowerCase(),
                            status: dbStatus,
                            createdAt: updatedMember.dateJoined ? new Date(updatedMember.dateJoined).toISOString() : new Date().toISOString(),
                            operatorIds: updatedMember.operatorIds || []
                        } as unknown as Member];
                    }
                });
            } else {
                // If member's status doesn't match this tab's status, remove it from this tab's cache
                queryClient.setQueryData(tabQueryKey, (oldData: Member[] | undefined) => {
                    if (!oldData) return oldData;
                    return oldData.filter(m => m.id !== updatedMember.id);
                });
            }
        });

        // Handle local state updates
        const memberExistsInFetchedData = [...membersList, ...invitationMembers].some(
            m => m.id === updatedMember.id
        );

        if (!memberExistsInFetchedData) {
            setData(prevData => {
                const filteredData = prevData.filter(item => item.id !== updatedMember.id);
                const shouldAddToCurrentTab =
                    (activeTab === "active" && memberStatus.toLowerCase() === "active") ||
                    (activeTab === "inactive" && memberStatus.toLowerCase() === "inactive") ||
                    (activeTab === "pending" && memberStatus.toLowerCase() === "pending");

                return shouldAddToCurrentTab ? [...filteredData, updatedMember] : filteredData;
            });
        } else {
            setData(prevData => prevData.filter(item => item.id !== updatedMember.id));
        }
    }, [queryClient, membersQueryKey, activeTab, activeOperator?.id, searchTerm, membersList, invitationMembers]);

    const addInvitationToCache = useCallback((invitation: Invitation) => {
        queryClient.setQueryData(invitationsQueryKey, (oldData: Invitation[] | undefined) => {
            if (!oldData) return [invitation];
            return [...oldData, invitation];
        });
    }, [queryClient, invitationsQueryKey]);

    // Event handlers
    const handleSubmitMember = async (values: any) => {
        setIsSubmitting(true);

        try {
            if (formMode === "add") {
                // Send invitation
                const result = await sendInvitation({
                    email: values.email,
                    role: values.role
                });

                // Add to cache if successful
                if (result.success && 'invitationId' in result && result.invitationId) {
                    const newInvitation: Invitation = {
                        id: result.invitationId,
                        email: values.email,
                        role: values.role,
                        status: "pending",
                        operatorId: activeOperator?.id || "",
                        expiresAt: 'expiresAt' in result && result.expiresAt ?
                            new Date(result.expiresAt) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                        inviterId: userData?.id || "",
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        inviter: {
                            id: userData?.id || "",
                            name: userData?.name || "",
                            email: userData?.email || ""
                        }
                    };

                    if (activeTab === "pending") {
                        addInvitationToCache(newInvitation);
                    }
                }
            } else if (formMode === "edit" && editMember) {
                if (editMember.status === "Pending") {
                    // Activate invitation logic
                    const result = await activateInvitation({
                        invitationId: editMember.id as string,
                        firstName: values.firstName,
                        lastName: values.lastName || '',
                        password: values.password,
                        role: values.role,
                        status: values.status
                    });

                    if (result.success && 'userId' in result) {
                        const activatedMember: UserMember = {
                            id: result.userId,
                            firstName: values.firstName,
                            lastName: values.lastName || '',
                            email: editMember.email,
                            role: values.role,
                            status: "Active",
                            dateJoined: new Date().toISOString().split('T')[0],
                            lastActive: "",
                            operatorIds: editMember.operatorIds || []
                        };

                        updateLocalCache(activatedMember);

                        if (activeTab === "pending") {
                            setData(prevData => prevData.filter(item => item.id !== editMember.id));

                            queryClient.invalidateQueries({
                                queryKey: ["invitations", activeOperator?.id, "pending"]
                            });
                            queryClient.invalidateQueries({
                                queryKey: ["members", activeOperator?.id, "active"]
                            });
                        }
                    }
                } else {
                    // Regular member edit logic
                    let updatesPerformed = false;
                    const updatedMember = { ...editMember };

                    // Update name if changed
                    if (editMember.firstName !== values.firstName || editMember.lastName !== values.lastName) {
                        await updateName({
                            userId: editMember.id as string,
                            firstName: values.firstName,
                            lastName: values.lastName
                        });
                        updatedMember.firstName = values.firstName;
                        updatedMember.lastName = values.lastName;
                        updatesPerformed = true;
                    }

                    // Update password if provided
                    if (values.password) {
                        await updatePassword({
                            userId: editMember.id as string,
                            password: values.password
                        });
                        updatesPerformed = true;
                    }

                    // Update role if changed
                    if (editMember.role !== values.role) {
                        try {
                            const operatorId = activeOperator?.id;
                            if (!operatorId) throw new Error("No active operator selected");
                            if (!editMember.id) throw new Error("No user ID available");

                            await updateRole({
                                userId: editMember.id as string,
                                role: values.role as "admin" | "member" | "owner",
                                operatorId
                            });

                            updatedMember.role = values.role;
                            updatesPerformed = true;
                        } catch (error) {
                        }
                    }

                    // Update status if changed
                    if (editMember.status !== values.status) {
                        try {
                            const operatorId = activeOperator?.id;
                            if (!operatorId) throw new Error("No active operator selected");
                            if (!editMember.id) throw new Error("No user ID available");

                            await updateStatus({
                                userId: editMember.id as string,
                                status: values.status,
                                operatorId
                            });

                            updatedMember.status = values.status;
                            updatesPerformed = true;

                            queryClient.invalidateQueries({
                                queryKey: ["members", activeOperator?.id, "active"]
                            });
                            queryClient.invalidateQueries({
                                queryKey: ["members", activeOperator?.id, "inactive"]
                            });
                            queryClient.invalidateQueries({
                                queryKey: ["members", activeOperator?.id, "pending"]
                            });
                        } catch (error) {
                        }
                    }

                    if (updatesPerformed) {
                        updateLocalCache(updatedMember);
                    }
                }
            }
        } catch (error) {
        } finally {
            setDialogOpen(false);
            setIsSubmitting(false);
            setEditMember(null);
        }
    };

    const handleEditClick = (member: UserMember) => {
        setEditMember(member);
        setFormMode("edit");
        setDialogOpen(true);
    };

    const handleAddClick = () => {
        setFormMode("add");
        setEditMember(null);
        setDialogOpen(true);
    };

    const handlePageChange = (newPage: number) => {
        setPagination(prev => ({ ...prev, page: newPage }));
    };

    const handlePageSizeChange = (newSize: number) => {
        setPagination({ page: 1, limit: newSize });
    };

    return (
        <section className="user-management-page">
            <article className="user-management-container">
                <div className="user-management-wrapper">
                    <section className="user-management-sections px-8">
                        <UserManagementHeader
                            count={filteredData.length}
                            onAddClick={handleAddClick}
                        />

                        <UserManagementTable
                            activeTab={activeTab}
                            setActiveTab={setActiveTab}
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            isLoading={isLoading}
                            filteredData={filteredData as UserMember[]}
                            paginatedData={paginatedData as UserMember[]}
                            totalPages={totalPages}
                            pagination={pagination}
                            handlePageChange={handlePageChange}
                            handlePageSizeChange={handlePageSizeChange}
                            handleEditClick={handleEditClick}
                        />

                        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <UserManagementDialog
                                formMode={formMode}
                                editMember={editMember}
                                isSubmitting={isSubmitting || isSendingInvitation}
                                dialogOpen={dialogOpen}
                                handleSubmitMember={handleSubmitMember}
                                setDialogOpen={setDialogOpen}
                            />
                        </Dialog>
                    </section>
                </div>
            </article>
        </section>
    );
}

export default UserManagementPage;