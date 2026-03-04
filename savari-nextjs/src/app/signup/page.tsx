import { SignupForm } from "~/components/features/auth/signup-form";
import { getInvitation } from "~/server/invitations";

interface SignupPageProps {
    searchParams: { invite_token?: string };
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
    // Handle invite token from URL search params (build-safe)
    const inviteToken = searchParams.invite_token;

    // Verify invitation if token exists  
    let invitationEmail: string | null = null;
    if (inviteToken) {
        try {
            const invitation = await getInvitation(inviteToken);
            invitationEmail = invitation?.email ?? null;
        } catch (error) {
            // Handle invitation error gracefully
        }
    }

    return (
        <div className="bg-muted flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
            <div className="flex w-full max-w-sm flex-col gap-6">
                <img
                    src="/SavariLogo.svg"
                    width={300}
                    alt="Savari Logo"
                    className="mx-auto mb-4"
                />
                <SignupForm
                    invite_token={inviteToken}
                    initialEmail={invitationEmail}
                />
            </div>
        </div>
    );
}
