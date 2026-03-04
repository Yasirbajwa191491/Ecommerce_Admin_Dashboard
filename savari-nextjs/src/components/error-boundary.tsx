"use client";

import { Component, type ReactNode } from "react";
import { Button } from "~/components/ui/button";

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: any) {

        // Handle authentication errors
        if (error.message.includes('Unauthorized') ||
            error.message.includes('Authentication') ||
            error.message.includes('401') ||
            error.message.includes('403')) {
            window.location.href = '/';
            return;
        }
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex min-h-screen flex-col items-center justify-center p-4">
                    <div className="text-center">
                        <h1 className="text-2xl font-bold text-red-600 mb-4">
                            Something went wrong
                        </h1>
                        <p className="text-gray-600 mb-6">
                            {this.state.error?.message || "An unexpected error occurred"}
                        </p>
                        <div className="space-x-4">
                            <Button
                                onClick={() => {
                                    this.setState({ hasError: false, error: undefined });
                                    window.location.reload();
                                }}
                            >
                                Try again
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => window.location.href = '/'}
                            >
                                Go to login
                            </Button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
} 