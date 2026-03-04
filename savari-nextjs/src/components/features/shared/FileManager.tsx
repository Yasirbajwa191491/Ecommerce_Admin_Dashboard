"use client";

import { useEffect, useState } from 'react';

export function FileManager() {
    const [files, setFiles] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        fetchFiles();
    }, []);

    const fetchFiles = async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/manage-files');
            const data = await response.json();
            setFiles(data.files || []);
        } catch (error) {
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteAll = async () => {
        if (!window.confirm("Are you sure you want to delete ALL files?")) return;

        setIsLoading(true);
        try {
            const fileKeys = files.map(file => file.key);
            const response = await fetch('/api/manage-files', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ fileKeys }),
            });

            if (!response.ok) throw new Error('Failed to delete files');

            setFiles([]);
            alert('All files deleted successfully');
        } catch (error) {
            alert('Failed to delete files');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteByPrefix = async (prefix: string) => {
        if (!window.confirm(`Are you sure you want to delete all files with prefix "${prefix}"?`)) return;

        setIsLoading(true);
        try {
            const filesToDelete = files.filter(file => file.name.startsWith(prefix));
            const fileKeys = filesToDelete.map(file => file.key);

            const response = await fetch('/api/manage-files', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ fileKeys }),
            });

            if (!response.ok) throw new Error('Failed to delete files');

            setFiles(files.filter(file => !file.name.startsWith(prefix)));
            alert(`Files with prefix "${prefix}" deleted successfully`);
        } catch (error) {
            alert('Failed to delete files');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteSingle = async (fileKey: string, fileName: string) => {
        if (!window.confirm(`Are you sure you want to delete "${fileName}"?`)) return;

        setIsLoading(true);
        try {
            const response = await fetch('/api/manage-files', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ fileKeys: [fileKey] }),
            });

            if (!response.ok) throw new Error('Failed to delete file');

            setFiles(files.filter(file => file.key !== fileKey));
            alert('File deleted successfully');
        } catch (error) {
            alert('Failed to delete file');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-4">
            <h2 className="text-xl font-bold mb-4">File Manager</h2>

            <button
                onClick={handleDeleteAll}
                disabled={isLoading || files.length === 0}
                className="bg-red-500 text-white px-4 py-2 rounded mb-4 disabled:opacity-50"
            >
                {isLoading ? "Deleting..." : "Delete All Files"}
            </button>

            <button
                onClick={() => handleDeleteByPrefix("job-quote-")}
                disabled={isLoading || !files.some(f => f.name.startsWith("job-quote-"))}
                className="bg-red-500 text-white px-4 py-2 rounded mb-4 ml-4 disabled:opacity-50"
            >
                {isLoading ? "Deleting..." : "Delete All Job Quotes"}
            </button>

            {isLoading && files.length === 0 ? (
                <p>Loading files...</p>
            ) : (
                <div className="mt-4">
                    <h3 className="font-semibold mb-2">Files ({files.length})</h3>
                    <ul className="space-y-2">
                        {files.map((file) => (
                            <li key={file.id} className="flex justify-between items-center p-2 border rounded">
                                <div className="flex-1">
                                    <span>{file.name}</span>
                                    <span className="block text-sm text-gray-500">
                                        {new Date(file.uploadedAt).toLocaleDateString()} -
                                        {(file.size / 1024).toFixed(2)} KB
                                    </span>
                                </div>
                                <button
                                    onClick={() => handleDeleteSingle(file.key, file.name)}
                                    disabled={isLoading}
                                    className="bg-red-500 text-white px-3 py-1 rounded text-sm disabled:opacity-50"
                                >
                                    Delete
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}