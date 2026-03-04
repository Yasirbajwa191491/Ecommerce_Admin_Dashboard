import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { customSession, organization } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { sendOrganizationInvitation } from "~/components/features/email/organization";
import { db } from "~/db/drizzle"; // your drizzle instance
import { authSchema } from "~/db/schema/auth-schema";
import { cacheUser, getCachedUser } from "~/lib/utils/cache";
import { getBaseUrl } from "~/lib/utils/payment-urls";
import { getPublicOperatorById } from "~/server/operators";

// Direct environment variable access for server-side auth
function getAuthBaseUrl(): string {
  const url = process.env.BETTER_AUTH_URL || 
              process.env.NEXT_PUBLIC_APP_URL || 
              'http://localhost:3000';
  
  // Fix protocol if missing for production domains
  if (url && !url.startsWith('http') && url.includes('savari.io')) {
    return `https://${url}`;
  }
  
  return url;
}

// Define session type

// Define types for your extended user session
type ExtendedUser = {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    createdAt: Date;
    updatedAt: Date;
    cacheHash?: string;
    activeOperatorId?: string | null;
    role?: string;
    // Operator details in session
    activeOperatorCurrency?: string;
    activeOperatorCountry?: string;
    activeOperatorTimezone?: string;
};
export const auth = betterAuth({
    baseURL: getAuthBaseUrl(),
    emailAndPassword: {
        enabled: true,
        minPasswordLength: 8,
        maxPasswordLength: 128
    },
    session: {
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60,
        },
        user: {
            fields: ['cacheHash', 'activeOperatorId', 'role', 'firstName', 'lastName', 'activeOperatorCurrency', 'activeOperatorCountry', 'activeOperatorTimezone']
        }
    },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user: authSchema.user,
            session: authSchema.session,
            account: authSchema.account,
            verification: authSchema.verification,
            organization: authSchema.operator,
            organizationMembership: authSchema.member,
            organizationInvitation: authSchema.invitation
        }
    }),
    plugins: [
        organization({
            async sendInvitationEmail(data) {
                // Generate invite link using the invitation ID
                const inviteLink = `${getAuthBaseUrl()}/accept-invitation?token=${data.invitation.id}`;
                await sendOrganizationInvitation({
                    email: data.email,
                    invitedByUsername: data.inviter.user.name,
                    teamName: data.organization.name,
                    inviteLink: inviteLink,
                });
            },
        }),
        nextCookies(),
        customSession(async ({ user, session }) => {
            try {
                // Type assertion for the user object
                const currentUser = user as ExtendedUser;

                // Quick exit if all required fields are already present
                if (currentUser.activeOperatorId !== undefined && currentUser.firstName !== undefined) {
                    return { user: currentUser, session };
                }

                // Try cache first if hash exists - prioritize cache lookup
                if (currentUser.cacheHash) {
                    const cachedUser = getCachedUser(currentUser.cacheHash);
                    if (cachedUser && cachedUser.activeOperatorId !== undefined) {
                        return {
                            user: {
                                ...currentUser,
                                activeOperatorId: cachedUser.activeOperatorId,
                                firstName: cachedUser.firstName || "",
                                lastName: cachedUser.lastName || "",
                                // Include cached operator details if available
                                activeOperatorCurrency: cachedUser.activeOperatorCurrency ?? "GBP",
                                activeOperatorCountry: cachedUser.activeOperatorCountry ?? "GB",
                                activeOperatorTimezone: cachedUser.activeOperatorTimezone ?? "Europe/London",
                            },
                            session
                        };
                    }
                }

                // Only query DB if cache miss and required data is missing
                const [fullUser] = await db.select()
                    .from(authSchema.user)
                    .where(eq(authSchema.user.id, currentUser.id))
                    .limit(1);

                if (!fullUser) {
                    throw new Error("User not found");
                }

                // Handle name field synchronization in both directions
                let firstName = fullUser.firstName;
                let lastName = fullUser.lastName;
                let name = fullUser.name;
                let needsUpdate = false;

                // If name is missing but firstName/lastName exist, combine them
                if (!name && (firstName || lastName)) {
                    name = [firstName, lastName].filter(Boolean).join(' ').trim();
                    needsUpdate = true;
                }

                // If firstName/lastName are missing but name exists, split the name
                if ((!firstName || !lastName) && name) {
                    const nameParts = name.trim().split(' ');
                    firstName = firstName || nameParts[0] || '';
                    lastName = lastName || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '');
                    needsUpdate = true;
                }

                // Update the database if any changes are needed
                if (needsUpdate) {
                    try {
                        await db.update(authSchema.user)
                            .set({
                                name: name || '',
                                firstName: firstName,
                                lastName: lastName || null,
                                updatedAt: new Date()
                            })
                            .where(eq(authSchema.user.id, currentUser.id));
                    } catch (dbError) {
                        // Continue without failing the session
                    }
                }

                // Get operator details if activeOperatorId exists
                let operator: any = null;
                if (fullUser.activeOperatorId) {
                    try {
                        operator = await getPublicOperatorById(fullUser.activeOperatorId);
                    } catch (error) {
                        // Continue without operator details rather than failing the session
                    }
                }

                // Cache the full user object with operator details for next time
                const userCacheHash = cacheUser({
                    id: fullUser.id,
                    name: name || fullUser.name || '',
                    email: fullUser.email,
                    activeOperatorId: fullUser.activeOperatorId ?? null,
                    emailVerified: fullUser.emailVerified,
                    image: fullUser.image ?? null,
                    firstName: firstName ?? "",
                    lastName: lastName ?? "",
                    activeOperatorCurrency: operator?.currency ?? "GBP",
                    activeOperatorCountry: operator?.countryCode ?? "GB",
                    activeOperatorTimezone: operator?.timeZone ?? "Europe/London"
                });

                // Return enriched user object with operator details
                return {
                    user: {
                        ...currentUser,
                        cacheHash: userCacheHash,
                        name: name || fullUser.name || currentUser.name,
                        activeOperatorId: fullUser.activeOperatorId,
                        firstName: firstName ?? "",
                        lastName: lastName ?? "",
                        role: fullUser.role,
                        // Include operator details in session
                        activeOperatorCurrency: operator?.currency ?? "GBP",
                        activeOperatorCountry: operator?.countryCode ?? "GB",
                        activeOperatorTimezone: operator?.timeZone ?? "Europe/London",
                    },
                    session
                };
            } catch (error) {
                // Return minimal session on error to avoid blocking auth
                return { user, session };
            }
        }),

    ]
});