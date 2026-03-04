import { createAuthClient } from "better-auth/client";
import { organizationClient } from "better-auth/client/plugins";
import { getBaseUrl } from "~/lib/utils/payment-urls";

export const authClient = createAuthClient({
    baseURL: getBaseUrl(),
    plugins: [organizationClient()],
    fetchOptions: {
        onError: (context) => {
            const { response } = context;

            // Log auth errors but don't automatically redirect
            if (response && (response.status === 401 || response.status === 403)) {
                // Don't automatically redirect - let the app handle auth state
            }
        }
    }
})