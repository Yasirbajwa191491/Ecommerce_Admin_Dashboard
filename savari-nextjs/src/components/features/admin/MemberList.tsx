// components/operator/MemberList.tsx
import { Card, CardContent } from "~/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { type Member } from "../../../server/operators";


interface MemberListProps {
    members: Member[];
    isLoading?: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function MemberList({ members, isLoading, open, onOpenChange }: MemberListProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange} >
            <DialogContent className="min-w-[800px]">
                <DialogHeader>
                    <DialogTitle>Operator Members</DialogTitle>
                </DialogHeader>
                <Card>
                    <CardContent className="pt-6">
                        <Table className="min-w-[600px]">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Joined At</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={4}>
                                            <Skeleton className="h-4 w-full" />
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    members.map((member) => (
                                        <TableRow key={member.id}>
                                            <TableCell>{member.name}</TableCell>
                                            <TableCell>{member.email}</TableCell>
                                            <TableCell>{member.role}</TableCell>
                                            <TableCell>
                                                {member.createdAt ? new Date(member.createdAt).toLocaleString() : "—"}
                                            </TableCell>

                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </DialogContent>
        </Dialog>
    );
}