// app/accept-invitation/page.tsx
import { redirect } from "next/navigation";
import { Button } from "~/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
} from "~/components/ui/card";
import { acceptInvitation, getInvitation, rejectInvitation } from "~/server/invitations";

export default async function AcceptInvitationPage({
    searchParams,
}: {
    searchParams: {
        token?: string;
        error?: string;
        success?: string;
    };
}) {
    if (!searchParams.token) {
        return (
            <div className="container flex h-screen w-screen flex-col items-center justify-center">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle>Invalid Invitation</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p>The invitation link you used is invalid.</p>
                        <form action={async () => {
                            "use server";
                            redirect("/tms/dashboard");
                        }}>
                            <Button
                                variant="link"
                                className="mt-4 px-0"
                                type="submit"
                            >
                                Return to home
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const invitation = await getInvitation(searchParams.token);

    if (!invitation) {
        return (
            <div className="container flex h-screen w-screen flex-col items-center justify-center">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle>Invitation Not Found</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p>This invitation has expired or does not exist.</p>
                        <form action={async () => {
                            "use server";
                            redirect("/");
                        }}>
                            <Button
                                variant="link"
                                className="mt-4 px-0"
                                type="submit"
                            >
                                Return to home
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Redirect to login/signup with invitation token - user must be authenticated first
    redirect(`/?invite_token=${searchParams.token}`);

    const handleDecline = async () => {
        "use server";
        const result = await rejectInvitation(searchParams.token!);

        if (result.success) {
            redirect("/tms/dashboard?invite=rejected");
        } else {
            redirect(`/accept-invitation?token=${searchParams.token}&error=${encodeURIComponent(result.error ?? "Failed to reject invitation")}`);
        }
    };

    return (
        <div className="container flex h-screen w-screen flex-col items-center justify-center ">
            <Card className="w-full max-w-md shadow-lg">
                <CardHeader className="text-center space-y-4">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-8 w-8 text-blue-600"
                        >
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                    </div>
                    <CardTitle className="text-2xl">
                        Join {invitation.operator?.name ?? 'new organization'}
                    </CardTitle>
                    <CardDescription className="text-sm">
                        {invitation.inviter?.name ? (
                            `Invited by ${invitation.inviter.name}`
                        ) : (
                            'You have been invited to join'
                        )}
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {searchParams.error && (
                        <div className="rounded-md bg-red-50 p-4">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <svg
                                        className="h-5 w-5 text-red-400"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                    >
                                        <path
                                            fillRule="evenodd"
                                            d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                            clipRule="evenodd"
                                        />
                                    </svg>
                                </div>
                                <div className="ml-3">
                                    <h3 className="text-sm font-medium text-red-800">
                                        {searchParams.error}
                                    </h3>
                                </div>
                            </div>
                        </div>
                    )}
                    <div className="flex items-center justify-center gap-4 mt-4">
                        <form action={handleDecline}>
                            <Button
                                type="submit"
                                variant="outline"
                                className="w-full"
                            >
                                Decline
                            </Button>
                        </form>
                        <form action={handleAccept}>
                            <Button
                                type="submit"
                                className="w-full"
                                variant="default"
                                size="lg"
                            >
                                Accept Invitation
                            </Button>
                        </form>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}