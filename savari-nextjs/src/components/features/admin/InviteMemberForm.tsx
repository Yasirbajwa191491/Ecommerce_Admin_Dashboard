"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useInviteMember } from "~/hooks/queries/use-admin";
import { Button } from "../../ui/button";
import {
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "../../ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "../../ui/form";
import { Input } from "../../ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../ui/select";

const formSchema = z.object({
    email: z.string().email("Please enter a valid email address"),
    role: z.enum(["admin", "member", "owner"]),
});

type FormValues = z.infer<typeof formSchema>;

type InviteMemberFormProps = {
    onClose: () => void;
    operatorId: string;
};

export function InviteMemberForm({ onClose, operatorId }: InviteMemberFormProps) {
    const inviteMemberMutation = useInviteMember();

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            email: "",
            role: "member",
        },
    });

    const onSubmit = async (data: FormValues) => {
        try {
            await inviteMemberMutation.mutateAsync({
                ...data,
                operatorId,
            });
            form.reset();
            onClose();
        } catch (error) {
            // Error is handled by the mutation's onError
        }
    };

    return (
        <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
                <DialogTitle>Invite Member</DialogTitle>
            </DialogHeader>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Email Address</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="Enter email address"
                                        type="email"
                                        disabled={inviteMemberMutation.isPending}
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="role"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Role</FormLabel>
                                <Select
                                    onValueChange={field.onChange}
                                    defaultValue={field.value}
                                    disabled={inviteMemberMutation.isPending}
                                >
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a role" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="member">Member</SelectItem>
                                        <SelectItem value="admin">Admin</SelectItem>
                                        <SelectItem value="owner">Owner</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="flex justify-end space-x-2 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={inviteMemberMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={inviteMemberMutation.isPending}
                        >
                            {inviteMemberMutation.isPending ? "Sending..." : "Send Invitation"}
                        </Button>
                    </div>
                </form>
            </Form>
        </DialogContent>
    );
}