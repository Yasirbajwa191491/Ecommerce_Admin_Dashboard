"use client";

import { ChevronDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";

interface EmailTemplateSelectorProps {
    onTemplateSelect: (template: { subject: string; content: string }) => void;
    templates: Array<{
        id: string;
        name: string;
        subject: string;
        editorContent: string;
    }>;
    isLoading: boolean;
    searchValue: string;
    onSearchChange: (value: string) => void;
}

export function EmailTemplateSelector({
    onTemplateSelect,
    templates,
    isLoading,
    searchValue,
    onSearchChange
}: EmailTemplateSelectorProps) {
    const [selectedTemplate, setSelectedTemplate] = useState<{
        id: string;
        name: string;
    } | null>(null);

    const handleSelect = (template: {
        id: string;
        name: string;
        subject: string;
        editorContent: string;
    }) => {
        setSelectedTemplate({ id: template.id, name: template.name });
        onTemplateSelect({
            subject: template.subject,
            content: template.editorContent
        });
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 min-w-[180px]">
                    {isLoading ? (
                        <Loader2 className="h-4 w-4 text-destructive animate-spin" />
                    ) : (
                        <>
                            <span className="truncate">
                                {selectedTemplate?.name || "Use Email Template"}
                            </span>
                            <ChevronDown className="h-4 w-4" />
                        </>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[250px]">
                <div className="p-2">
                    <Input
                        type="text"
                        placeholder="Search templates..."
                        value={searchValue}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="text-sm"
                    />
                </div>

                {isLoading ? (
                    <div className="flex justify-center p-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                    </div>
                ) : templates.length === 0 ? (
                    <div className="p-2 text-sm text-center text-gray-500">
                        No templates found
                    </div>
                ) : (
                    templates.map((template) => (
                        <DropdownMenuItem
                            key={template.id}
                            onSelect={() => handleSelect(template)}
                            className="flex flex-col items-start"
                        >
                            <span className="font-medium">{template.name}</span>
                            {/* <span className="text-xs text-gray-500 truncate w-full">
                                Subject: {template.subject}
                            </span> */}
                        </DropdownMenuItem>
                    ))
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}