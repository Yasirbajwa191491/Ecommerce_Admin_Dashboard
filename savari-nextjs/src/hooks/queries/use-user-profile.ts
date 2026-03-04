import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authClient } from "~/lib/auth/auth-client";
import { useUploadThing } from "~/lib/utils/uploadthing";
import { changeUserPassword, updateUserProfile } from "~/server/users";

// Query Key
export const USER_PROFILE_KEY = ["user-profile"] as const;

// Types
interface UpdateProfileData {
    firstName?: string;
    lastName?: string;
    image?: string;
}

interface ChangePasswordData {
    currentPassword: string;
    newPassword: string;
}

interface UserProfile {
    id: string;
    name: string;
    firstName?: string;
    lastName?: string;
    email: string;
    image?: string | null;
}

// Fetch current user profile
export function useUserProfile() {
    const queryClient = useQueryClient();

    // Query for fetching user profile
    const profileQuery = useQuery({
        queryKey: USER_PROFILE_KEY,
        queryFn: async () => {
            const session = await authClient.getSession();
            return session?.data?.user as UserProfile | undefined;
        },
    });

    // Mutation for updating profile
    const updateProfileMutation = useMutation<
        { success: boolean; message: string; data?: any },
        Error,
        UpdateProfileData
    >({
        mutationFn: async (data: UpdateProfileData) => {
            if (!profileQuery.data?.id) throw new Error("No user ID found");

            const res = await updateUserProfile(profileQuery.data.id, data)

            if (!res.success) {
                throw new Error(res.message || "Failed to update profile");
            }
            return res;
        },
        onSuccess: (result, variables) => {
            // Optimistically update the cache with the new values
            queryClient.setQueryData(USER_PROFILE_KEY, (old: UserProfile | undefined) => {
                // Ensure old exists and has required properties
                if (!old) return undefined;
                // Safely split name if present, fallback to empty strings
                const [oldFirstName = "", ...oldLastNameParts] = (old.name ?? "").split(" ");
                const newFirstName = variables.firstName ?? oldFirstName;
                const newLastName = variables.lastName ?? oldLastNameParts.join(" ");
                return {
                    id: old.id,
                    email: old.email,
                    name: [newFirstName, newLastName].filter(Boolean).join(" ").trim(),
                    image: variables.image ?? old.image,
                    firstName: newFirstName,
                    lastName: newLastName,
                };
            });
            // Still force a session refresh in the background
            authClient.getSession({ query: { disableCookieCache: true } });
            // toast.success("Profile updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update profile");
        },
    });

    // Mutation for changing password
    const changePasswordMutation = useMutation<
        { success: boolean; message: string },
        Error,
        ChangePasswordData
    >({
        mutationFn: async (data: ChangePasswordData) => {
            if (!profileQuery.data?.id) throw new Error("No user ID found");
            const res = await changeUserPassword(
                profileQuery.data.id,
                data.currentPassword,
                data.newPassword
            );

            if (!res.success) {
                throw new Error(res.message || "Failed to change password");
            }

            return res;
        },
        onSuccess: async () => {
            // Invalidate the session and force a refresh
            queryClient.invalidateQueries({ queryKey: USER_PROFILE_KEY });
            await authClient.getSession({ query: { disableCookieCache: true } });
            //toast.success("Password changed successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to change password");
        },
    });

    return {
        profile: profileQuery.data,
        isLoading: profileQuery.isLoading,
        updateProfile: updateProfileMutation.mutateAsync,
        isUpdating: updateProfileMutation.isPending,
        updateError: updateProfileMutation.error,
        changePassword: changePasswordMutation.mutateAsync,
        isChangingPassword: changePasswordMutation.isPending,
        changePasswordError: changePasswordMutation.error,
    };
}

// Upload user profile image (returns URL)
export function useUploadUserImage() {
    const { startUpload } = useUploadThing("userProfileImage");
    return useMutation({
        mutationFn: async (file: File) => {
            const res = await startUpload([file]);
            if (!res || res.length === 0) {
                throw new Error("Failed to upload image");
            }
            const { url } = res[0] as {
                url: string;
            };
            if (!url) {
                throw new Error("No URL returned from upload");
            }
            return url;
        },

        onSuccess: (url) => {
            toast.success("Image uploaded");
            // updateProfile({ image: url })
        },

        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Upload failed");
        },
    });
}

