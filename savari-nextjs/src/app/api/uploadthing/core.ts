import { headers } from "next/headers";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError, UTApi } from "uploadthing/server";
import { auth } from "~/lib/auth/auth";
import { getClientOperatorData } from "~/server/operators";

const f = createUploadthing();

export const ourFileRouter = {
    // Existing image uploader
    imageUploader: f({
        image: {
            maxFileSize: "4MB",
            maxFileCount: 1,
        },
    })
        .middleware(async ({ req }) => {
            const session = await auth.api.getSession({
                headers: await headers()
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            return { userId: session.user.id };
        })
        .onUploadComplete(({ metadata, file }) => {
            return { uploadedBy: metadata.userId };
        }),

    operatorLogo: f({
        image: {
            maxFileSize: "2MB",
            maxFileCount: 1,
        },
    })
        .middleware(async ({ req }) => {
            const session = await auth.api.getSession({
                headers: await headers()
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            const { activeOperator } = await getClientOperatorData();
            if (!activeOperator?.id) {
                throw new UploadThingError("No active operator");
            }

            return {
                userId: session.user.id,
                operatorId: activeOperator.id
            };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            const utapi = new UTApi();

            // Define type for file metadata
            type FileMetadata = {
                operatorId: string;
                uploadedBy: string;
                isOperatorLogo?: boolean;
                uploadedAt?: string;
            };

            // Extended type that includes metadata
            type FileWithMetadata = {
                name: string;
                key: string;
                size: number;
                customId: string | null;
                id: string;
                status: "Deletion Pending" | "Failed" | "Uploaded" | "Uploading";
                uploadedAt: number;
                metadata?: string;
            };

            try {
                // Get all files with their metadata
                const allFiles = await utapi.listFiles();

                // Find previous logos for this operator
                const oldLogos = (allFiles.files as FileWithMetadata[]).filter(f => {
                    // Skip current file
                    if (f.key === file.key) return false;

                    // Check if metadata exists
                    if (!f.metadata) {
                        return false;
                    }

                    try {
                        const fileMeta = JSON.parse(f.metadata) as FileMetadata;
                        const isMatch = fileMeta.operatorId === metadata.operatorId &&
                            fileMeta.isOperatorLogo === true;
                        return isMatch;
                    } catch (e) {
                        return false;
                    }
                });


                // Delete old logos if any exist
                if (oldLogos.length > 0) {
                    const deleteResult = await utapi.deleteFiles(oldLogos.map(f => f.key));

                    if (!deleteResult.success) {
                        throw new Error('Failed to delete old logos');
                    }
                }

                // Prepare metadata for the new file
                const fileMetadata: FileMetadata = {
                    operatorId: metadata.operatorId,
                    uploadedBy: metadata.userId,
                    isOperatorLogo: true,
                    uploadedAt: new Date().toISOString()
                };

                return {
                    uploadedBy: metadata.userId,
                    operatorId: metadata.operatorId,
                    virtualPath: `logos/${metadata.operatorId}/${file.name}`,
                    key: file.key,
                    url: file.url,
                    deletedOldLogos: oldLogos.length,
                    oldLogoKeys: oldLogos.map(f => f.key),
                    metadata: JSON.stringify(fileMetadata)
                };
            } catch (error) {
                return {
                    uploadedBy: metadata.userId,
                    operatorId: metadata.operatorId,
                    virtualPath: `logos/${metadata.operatorId}/${file.name}`,
                    key: file.key,
                    url: file.url,
                    error: error instanceof Error ? error.message : 'Logo processing failed',
                    metadata: JSON.stringify({
                        operatorId: metadata.operatorId,
                        uploadedBy: metadata.userId,
                        isOperatorLogo: true,
                        uploadedAt: new Date().toISOString()
                    } as FileMetadata)
                };
            }
        }),

    /// User profile image uploader



    // Comments attachments uploader for Liveblocks
    commentAttachment: f({
        image: {
            maxFileSize: "4MB",
            maxFileCount: 1,
        },
        "application/pdf": {
            maxFileSize: "10MB",
            maxFileCount: 1,
        },
        text: {
            maxFileSize: "1MB",
            maxFileCount: 1,
        }
    })
        .middleware(async ({ req }) => {
            const session = await auth.api.getSession({
                headers: await headers(),
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            const { activeOperator } = await getClientOperatorData();

            if (!activeOperator?.id) {
                throw new UploadThingError("No active operator");
            }

            return {
                userId: session.user.id,
                operatorId: activeOperator.id,
            };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            return {
                uploadedBy: metadata.userId,
                operatorId: metadata.operatorId,
                url: file.url,
                name: file.name,
                size: file.size,
                type: file.type
            };
        }),

    userProfileImage: f({
        image: {
            maxFileSize: "2MB",
            maxFileCount: 1,
        },
    })
        .middleware(async ({ req }) => {
            const session = await auth.api.getSession({
                headers: await headers(),
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            const { activeOperator } = await getClientOperatorData();

            if (!activeOperator?.id) {
                throw new UploadThingError("No active operator");
            }

            return {
                userId: session.user.id,
                operatorId: activeOperator.id,
            };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            const utapi = new UTApi();

            type FileMetadata = {
                userId: string;
                operatorId: string;
                isUserProfileImage?: boolean;
                uploadedAt?: string;
            };

            type FileWithMetadata = {
                name: string;
                key: string;
                size: number;
                customId: string | null;
                id: string;
                status: "Deletion Pending" | "Failed" | "Uploaded" | "Uploading";
                uploadedAt: number;
                metadata?: string;
            };

            try {
                const allFiles = await utapi.listFiles();

                const oldProfileImages = (allFiles.files as FileWithMetadata[]).filter((f) => {
                    if (f.key === file.key || !f.metadata) return false;

                    try {
                        const parsed = JSON.parse(f.metadata) as FileMetadata;
                        return parsed.userId === metadata.userId && parsed.isUserProfileImage === true;
                    } catch (e) {
                        return false;
                    }
                });

                if (oldProfileImages.length > 0) {
                    const deleteResult = await utapi.deleteFiles(oldProfileImages.map(f => f.key));

                    if (!deleteResult.success) {
                    }
                }

                const fileMetadata: FileMetadata = {
                    userId: metadata.userId,
                    operatorId: metadata.operatorId,
                    isUserProfileImage: true,
                    uploadedAt: new Date().toISOString(),
                };

                return {
                    uploadedBy: metadata.userId,
                    operatorId: metadata.operatorId,
                    key: file.key,
                    url: file.url,
                    deletedOldProfileImages: oldProfileImages.length,
                    metadata: JSON.stringify(fileMetadata),
                };
            } catch (err) {

                return {
                    uploadedBy: metadata.userId,
                    operatorId: metadata.operatorId,
                    key: file.key,
                    url: file.url,
                    error: err instanceof Error ? err.message : "Unknown error",
                    metadata: JSON.stringify({
                        userId: metadata.userId,
                        operatorId: metadata.operatorId,
                        isUserProfileImage: true,
                        uploadedAt: new Date().toISOString(),
                    }),
                };
            }
        }),



    // New PDF uploader for operator quotes
    operatorQuotePdf: f({
        pdf: {
            maxFileSize: "16MB",
            maxFileCount: 1,
        },
    })
        .middleware(async ({ req }) => {
            const session = await auth.api.getSession({
                headers: await headers()
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            const { activeOperator } = await getClientOperatorData();

            return {
                userId: session.user.id,
                operatorId: activeOperator?.id
            };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            // Create virtual path structure
            const virtualPath = `${metadata.operatorId}/Quotes/${file.name}`;

            return {
                uploadedBy: metadata.userId,
                operatorId: metadata.operatorId,
                virtualPath: virtualPath,
                actualKey: file.key,
                url: file.url
            };
        }),
} satisfies FileRouter;

// Extend router at runtime for data import CSV/XLS

export const dataImportFileRouter = {
    ...ourFileRouter,
    dataImport: f({
        "text/csv": {
            maxFileSize: "1GB",
            maxFileCount: 3,
        },
        "application/vnd.ms-excel": {
            maxFileSize: "1GB",
            maxFileCount: 3,
        },
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
            maxFileSize: "1GB",
            maxFileCount: 3,
        },
    })
        .middleware(async ({ req }) => {
            // Authenticate request – reuse the same session logic as other uploaders
            const session = await auth.api.getSession({
                headers: await headers(),
            });

            if (!session?.user?.id) {
                throw new UploadThingError("Unauthorized");
            }

            const { activeOperator } = await getClientOperatorData();

            return {
                userId: session.user.id,
                operatorId: activeOperator?.id ?? null,
            };
        })
        .onUploadComplete(async ({ metadata, file }) => {
            return {
                status: "uploaded",
                uploadedBy: metadata.userId,
                operatorId: metadata.operatorId,
                key: file.key,
                url: file.url,
            };
        }),
} as const;


export type OurFileRouter = typeof ourFileRouter;