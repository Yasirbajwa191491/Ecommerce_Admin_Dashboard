import { useCallback, useState } from 'react';
import { toast } from 'sonner';

interface UsePuppeteerPDFOptions {
    type: 'quote' | 'booking' | 'invoice';
    id: number;
    autoGenerate?: boolean;
}

interface PDFState {
    isGenerating: boolean;
    pdfUrl: string | null;
    error: string | null;
    generatedBlob: Blob | null;
}

export function usePuppeteerPDF({ type, id, autoGenerate = true }: UsePuppeteerPDFOptions) {
    const [state, setState] = useState<PDFState>({
        isGenerating: false,
        pdfUrl: null,
        error: null,
        generatedBlob: null,
    });

    const generatePDF = useCallback(async (): Promise<Blob | null> => {
        setState(prev => ({
            ...prev,
            isGenerating: true,
            error: null,
        }));

        try {
            const response = await fetch('/api/generate-pdf', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ type, id }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to generate PDF');
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            setState(prev => ({
                ...prev,
                isGenerating: false,
                pdfUrl: url,
                generatedBlob: blob,
                error: null,
            }));

            return blob;
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Failed to generate PDF';
            setState(prev => ({
                ...prev,
                isGenerating: false,
                error: errorMessage,
            }));
            toast.error(errorMessage);
            return null;
        }
    }, [type, id]);

    const getPDFUrl = useCallback(async (): Promise<string | undefined> => {
        if (state.pdfUrl) {
            return state.pdfUrl;
        }

        const blob = await generatePDF();
        if (blob) {
            return URL.createObjectURL(blob);
        }
        return undefined;
    }, [generatePDF, state.pdfUrl]);

    const downloadPDF = useCallback(async (filename?: string) => {
        let blob = state.generatedBlob;

        if (!blob) {
            blob = await generatePDF();
        }

        if (blob) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename || `${type}-${id}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }
    }, [generatePDF, state.generatedBlob, type, id]);

    const reset = useCallback(() => {
        if (state.pdfUrl) {
            URL.revokeObjectURL(state.pdfUrl);
        }
        setState({
            isGenerating: false,
            pdfUrl: null,
            error: null,
            generatedBlob: null,
        });
    }, [state.pdfUrl]);

    // Auto-generate on mount if enabled
    const { useEffect } = require('react');
    useEffect(() => {
        if (autoGenerate && !state.pdfUrl && !state.isGenerating && !state.error) {
            generatePDF();
        }
    }, [autoGenerate, generatePDF, state.pdfUrl, state.isGenerating, state.error]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (state.pdfUrl) {
                URL.revokeObjectURL(state.pdfUrl);
            }
        };
    }, [state.pdfUrl]);

    return {
        state,
        generatePDF,
        getPDFUrl,
        downloadPDF,
        reset,
    };
} 