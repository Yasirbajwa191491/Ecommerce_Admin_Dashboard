// app/server/file-upload.ts
'use server';

import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
const ALLOWED_MIME_TYPES = [
    'image/jpeg', 'image/jpg',
    'image/png',
    'image/svg+xml',
];
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const LOGO_DIR = path.join('public', 'logos');

// Initialize directory once
mkdir(LOGO_DIR, { recursive: true }).catch(console.error);

export async function uploadLogo(file: File): Promise<string> {
    // Validate file type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        throw new Error(`Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`);
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
        throw new Error(`File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`);
    }

    // Generate unique filename
    const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const fileName = `${randomUUID()}.${extension}`;
    const filePath = path.join(LOGO_DIR, fileName);
    const publicUrl = `/logos/${fileName}`;

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filePath, buffer);

    return publicUrl;
}

export async function deleteLogo(url: string): Promise<void> {
    if (!url?.startsWith('/logos/')) return;

    const fileName = path.basename(url);
    // Security: Prevent directory traversal attacks
    if (fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
        throw new Error('Invalid file name');
    }
    const filePath = path.join(LOGO_DIR, fileName);
    await unlink(filePath).catch(console.error);
}