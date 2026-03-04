"use client"

import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import {
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { useOperators } from "~/hooks";
import { type UserMember } from "~/types/entities/user-management";

interface MemberFormProps {
    onSubmit: (values: UserMember) => void;
    onCancel: () => void;
    isSubmitting?: boolean;
    isOpen?: boolean;
    mode: "add" | "edit";
    initialData?: UserMember;
}

export function MemberForm({
    onSubmit,
    onCancel,
    isSubmitting = false,
    isOpen,
    mode = "add",
    initialData
}: MemberFormProps) {
    const [formData, setFormData] = useState<UserMember>({
        firstName: "",
        lastName: "",
        email: "",
        role: "member",
        status: "Pending",
        password: "",
        confirmPassword: "",
        operatorIds: []
    });

    const [errors, setErrors] = useState<{
        firstName?: string;
        lastName?: string;
        email?: string;
        password?: string;
        confirmPassword?: string;
    }>({});

    const { data: operatorsData, isLoading: operatorsLoading } = useOperators();
    const operators = operatorsData?.operators || [];

    useEffect(() => {
        if (isOpen || initialData) {
            if (mode === "edit" && initialData) {
                const formattedRole = initialData.role ? initialData.role.toLowerCase() : "member";

                // If status is Pending, set it to Active by default
                const status = initialData.status === "Pending" ? "Active" : initialData.status;

                // Set default operatorIds for pending users
                const operatorIds = initialData.operatorIds || [];

                // For pending users, ensure we have at least one default operator
                // The operatorIds should already be set correctly from the invitation data
                // We don't need to modify it if it's already set

                setFormData({
                    ...initialData,
                    role: formattedRole,
                    status,
                    password: "",
                    confirmPassword: "",
                    operatorIds
                });
            } else {
                setFormData({
                    firstName: "",
                    lastName: "",
                    email: "",
                    role: "member",
                    status: "Pending",
                    password: "",
                    confirmPassword: "",
                    operatorIds: []
                });
            }
            setErrors({});
        }
    }, [isOpen, mode, initialData]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));

        if (errors[name as keyof typeof errors]) {
            setErrors(prev => ({ ...prev, [name]: undefined }));
        }
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData(prev => ({ ...prev, [name]: value }));

        // Clear any errors for this field
        if (errors[name as keyof typeof errors]) {
            setErrors(prev => ({ ...prev, [name]: undefined }));
        }
    };

    const handleOperatorToggle = (operatorId: string) => {
        setFormData(prev => {
            const currentOperatorIds = prev.operatorIds || [];
            if (currentOperatorIds.includes(operatorId)) {
                return {
                    ...prev,
                    operatorIds: currentOperatorIds.filter(id => id !== operatorId)
                };
            } else {
                return {
                    ...prev,
                    operatorIds: [...currentOperatorIds, operatorId]
                };
            }
        });
    };

    const handleSubmit = () => {
        const newErrors: {
            firstName?: string;
            lastName?: string;
            email?: string;
            password?: string;
            confirmPassword?: string;
        } = {};

        if (mode === "edit" && !formData.firstName?.trim()) {
            newErrors.firstName = "First name is required";
        }

        if (!formData.email?.trim()) {
            newErrors.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = "Please enter a valid email address";
        }

        if (mode === "edit" && formData.password) {
            if (formData.password.length < 6) {
                newErrors.password = "Password must be at least 6 characters";
            }

            if (formData.password !== formData.confirmPassword) {
                newErrors.confirmPassword = "Passwords do not match";
            }
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors as any);
            return;
        }

        onSubmit(formData);
    };

    const getSelectedOperatorsText = () => {
        if (!formData.operatorIds?.length) return "Select operators";

        if (formData.operatorIds.length === 1) {
            const selectedOperator = operators.find(op => op.id === formData.operatorIds?.[0]);
            return selectedOperator?.name || "1 operator selected";
        }

        return `${formData.operatorIds.length} operators selected`;
    };

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{mode === "add" ? "Add New User" : "Edit User"}</DialogTitle>
                <DialogDescription>
                    {mode === "add"
                        ? "Fill in the details to add a new team member."
                        : "Update the member's information."}
                </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
                {mode === "edit" && (
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="firstName">First Name <span className="text-red-500">*</span></Label>
                            <Input
                                id="firstName"
                                name="firstName"
                                value={formData.firstName}
                                onChange={handleInputChange}
                                className={errors.firstName ? "border-red-500" : ""}
                            />
                            {errors.firstName && (
                                <p className="text-sm text-red-500">{errors.firstName}</p>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="lastName">Last Name</Label>
                            <Input
                                id="lastName"
                                name="lastName"
                                value={formData.lastName}
                                onChange={handleInputChange}
                            />
                        </div>
                    </div>
                )}

                <div className="space-y-2">
                    <Label htmlFor="email">Email <span className="text-red-500">*</span></Label>
                    <Input
                        id="email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        className={errors.email ? "border-red-500" : ""}
                        disabled={mode === "edit"}
                    />
                    {errors.email && (
                        <p className="text-sm text-red-500">{errors.email}</p>
                    )}
                </div>

                {mode === "edit" && (
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                value={formData.password}
                                onChange={handleInputChange}
                                className={errors.password ? "border-red-500" : ""}
                            />
                            {errors.password && (
                                <p className="text-sm text-red-500">{errors.password}</p>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword">Confirm Password</Label>
                            <Input
                                id="confirmPassword"
                                name="confirmPassword"
                                type="password"
                                value={formData.confirmPassword}
                                onChange={handleInputChange}
                                className={errors.confirmPassword ? "border-red-500" : ""}
                            />
                            {errors.confirmPassword && (
                                <p className="text-sm text-red-500">{errors.confirmPassword}</p>
                            )}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="role">Role</Label>
                        <Select
                            value={formData.role}
                            onValueChange={(value) => handleSelectChange("role", value)}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select role" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="owner">Owner</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="member">Member</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {mode === "edit" && (
                    <div className="space-y-2">
                        <Label htmlFor="status">Status</Label>
                        <Select
                            value={formData.status}
                            onValueChange={(value) => handleSelectChange("status", value)}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Active">Active</SelectItem>
                                <SelectItem value="Inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>

            <DialogFooter>
                <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
                <Button onClick={handleSubmit} disabled={isSubmitting}>
                    {isSubmitting
                        ? (mode === "add" ? "Sending Invitation..." : "Updating...")
                        : (mode === "add" ? "Send Invitation" : "Update Member")}
                </Button>
            </DialogFooter>
        </DialogContent>
    );
}