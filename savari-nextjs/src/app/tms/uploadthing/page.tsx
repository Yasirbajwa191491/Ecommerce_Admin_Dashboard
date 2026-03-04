"use client";

import { toast } from 'sonner';
import { FileManager } from '~/components/features/shared/FileManager';
import { UploadButton } from '~/lib/utils/uploadthing';

export default function UploadThingPage() {
    return (
        <div>

            <main className="bg-black">
                <UploadButton
                    endpoint="operatorQuotePdf"
                    onClientUploadComplete={(res) => {
                        toast.success("Upload Completed");
                    }}
                    onUploadError={(error: Error) => {
                        toast.error(`ERROR! ${error.message}`);
                    }}
                />
            </main>


            <FileManager />
        </div>
    )
}
