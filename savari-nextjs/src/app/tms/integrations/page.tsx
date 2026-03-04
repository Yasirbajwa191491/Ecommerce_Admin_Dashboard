"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Plug, PlugZap, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StripeConfigModal } from "~/components/features/integrations/stripe-config-modal";
import { WonderfulModal } from "~/components/features/integrations/wonderful-modal";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import { Switch } from "~/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
    useStripeConnect,
    useStripeConnectionStatus,
    useStripeDisconnect,
    useStripeManualConnectionStatus,
    useStripeManualDisconnect,
    useUpdateIntegrationActiveStatus,
    useWonderfulConnectionStatus,
    useWonderfulDisconnect
} from "~/hooks/queries/use-integration-settings";

type IntegrationType = {
    id: string;
    name: string;
    description: string;
    image: string;
    connected: boolean;
    active: boolean;
};

const baseIntegrations: Omit<IntegrationType, 'connected' | 'active'>[] = [
    {
        id: "stripe",
        name: "Stripe",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgNjAgMjUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHBhdGggZmlsbD0iIzYzNWJmZiIgZD0iTTU5LjY0IDE0LjI4aC04LjA2Yy4xOSAxLjkzIDEuNiAyLjU1IDMuMiAyLjU1IDEuNjQgMCAyLjk2LS4zNyA0LjA1LS45NXYzLjMyYTguMzMgOC4zMyAwIDAgMS00LjU2IDEuMWMtNC4wMSAwLTYuODMtMi41LTYuODMtNy40OCAwLTQuMTkgMi4zOS03LjUyIDYuMy03LjUyIDMuOTIgMCA1Ljk2IDMuMjggNS45NiA3LjUgMCAuNC0uMDQgMS4yNi0uMDYgMS40OHptLTUuOTItNS42MmMtMS4wMyAwLTIuMTcuNzMtMi4xNyAyLjU4aDQuMjVjMC0xLjg1LTEuMDctMi41OC0yLjA4LTIuNTh6TTQwLjk1IDIwLjNjLTEuNDQgMC0yLjMyLS42LTIuOS0xLjA0bC0uMDIgNC42My00LjEyLjg3VjUuNTdoMy43NmwuMDggMS4wMmE0LjcgNC43IDAgMCAxIDMuMjMtMS4yOWMyLjkgMCA1LjYyIDIuNiA1LjYyIDcuNCAwIDUuMjMtMi43IDcuNi01LjY1IDcuNnpNNDAgOC45NWMtLjk1IDAtMS41NC4zNC0xLjk3LjgxbC4wMiA2LjEyYy40LjQ0Ljk4Ljc4IDEuOTUuNzggMS41MiAwIDIuNTQtMS42NSAyLjU0LTMuODcgMC0yLjE1LTEuMDQtMy44NC0yLjU0LTMuODR6TTI4LjI0IDUuNTdoNC4xM3YxNC40NGgtNC4xM1Y1LjU3em0wLTQuN0wzMi4zNyAwdjMuMzZsLTQuMTMuODhWLjg4em0tNC4zMiA5LjM1djkuNzlIMTkuOFY1LjU3aDMuN2wuMTIgMS4yMmMxLTEuNzcgMy4wNy0xLjQxIDMuNjItMS4yMnYzLjc5Yy0uNTItLjE3LTIuMjktLjQzLTMuMzIuODZ6bS04LjU1IDQuNzJjMCAyLjQzIDIuNiAxLjY4IDMuMTIgMS40NnYzLjM2Yy0uNTUuMy0xLjU0LjU0LTIuODkuNTRhNC4xNSA0LjE1IDAgMCAxLTQuMjctNC4yNGwuMDEtMTMuMTcgNC4wMi0uODZ2My41NGgzLjE0VjkuMWgtMy4xM3Y1Ljg1em0tOC43OC44NWMwIDEuODEtLjczIDIuMDUtMS4yNCAyLjA1LS40NSAwLTEuMjktLjI0LTEuMjktMS40NlY1LjU3aC00LjEzdjguMjhjMCAzLjE5IDIuMTcgNC4zNyA0LjY1IDQuMzcgMS42NCAwIDIuNC0uNDMgMy4xMy0xLjAzbC4xLjloMy41M2wuMDEtMTQuNTFINi4yNXY5Ljg1eiIvPjwvc3ZnPg==',
        description: "Use Stripe to handle all of your payments-related needs, manage revenue operations, and launch new business models.",
    },
    {
        id: "stripe-config",
        name: "Stripe Config",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgNjAgMjUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHBhdGggZmlsbD0iIzYzNWJmZiIgZD0iTTU5LjY0IDE0LjI4aC04LjA2Yy4xOSAxLjkzIDEuNiAyLjU1IDMuMiAyLjU1IDEuNjQgMCAyLjk2LS4zNyA0LjA1LS45NXYzLjMyYTguMzMgOC4zMyAwIDAgMS00LjU2IDEuMWMtNC4wMSAwLTYuODMtMi41LTYuODMtNy40OCAwLTQuMTkgMi4zOS03LjUyIDYuMy03LjUyIDMuOTIgMCA1Ljk2IDMuMjggNS45NiA3LjUgMCAuNC0uMDQgMS4yNi0uMDYgMS40OHptLTUuOTItNS42MmMtMS4wMyAwLTIuMTcuNzMtMi4xNyAyLjU4aDQuMjVjMC0xLjg1LTEuMDctMi41OC0yLjA4LTIuNTh6TTQwLjk1IDIwLjNjLTEuNDQgMC0yLjMyLS42LTIuOS0xLjA0bC0uMDIgNC42My00LjEyLjg3VjUuNTdoMy43NmwuMDggMS4wMmE0LjcgNC43IDAgMCAxIDMuMjMtMS4yOWMyLjkgMCA1LjYyIDIuNiA1LjYyIDcuNCAwIDUuMjMtMi43IDcuNi01LjY1IDcuNnpNNDAgOC45NWMtLjk1IDAtMS41NC4zNC0xLjk3LjgxbC4wMiA2LjEyYy40LjQ0Ljk4Ljc4IDEuOTUuNzggMS41MiAwIDIuNTQtMS42NSAyLjU0LTMuODcgMC0yLjE1LTEuMDQtMy44NC0yLjU0LTMuODR6TTI4LjI0IDUuNTdoNC4xM3YxNC40NGgtNC4xM1Y1LjU3em0wLTQuN0wzMi4zNyAwdjMuMzZsLTQuMTMuODhWLjg4em0tNC4zMiA5LjM1djkuNzlIMTkuOFY1LjU3aDMuN2wuMTIgMS4yMmMxLTEuNzcgMy4wNy0xLjQxIDMuNjItMS4yMnYzLjc5Yy0uNTItLjE3LTIuMjktLjQzLTMuMzIuODZ6bS04LjU1IDQuNzJjMCAyLjQzIDIuNiAxLjY4IDMuMTIgMS40NnYzLjM2Yy0uNTUuMy0xLjU0LjU0LTIuODkuNTRhNC4xNSA0LjE1IDAgMCAxLTQuMjctNC4yNGwuMDEtMTMuMTcgNC4wMi0uODZ2My41NGgzLjE0VjkuMWgtMy4xM3Y1Ljg1em0tOC43OC44NWMwIDEuODEtLjczIDIuMDUtMS4yNCAyLjA1LS40NSAwLTEuMjktLjI0LTEuMjktMS40NlY1LjU3aC00LjEzdjguMjhjMCAzLjE5IDIuMTcgNC4zNyA0LjY1IDQuMzcgMS42NCAwIDIuNC0uNDMgMy4xMy0xLjAzbC4xLjloMy41M2wuMDEtMTQuNTFINi4yNXY5Ljg1eiIvPjwvc3ZnPg==',
        description: "Manually configure Stripe by entering your publishable and secret keys for direct payment processing.",
    },
    {
        id: "wonderful",
        name: "Wonderful",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMTIwIDQwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGZpbGw9IiMwMEQ0QUEiIGQ9Ik0yMCA1aDgwYzguMjg0IDAgMTUgNi43MTYgMTUgMTVzLTYuNzE2IDE1LTE1IDE1SDIwQzExLjcxNiAzNSA1IDI4LjI4NCA1IDIwUzExLjcxNiA1IDIwIDV6Ii8+PHRleHQgeD0iNjAiIHk9IjI1IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1zaXplPSIxMiIgZm9udC13ZWlnaHQ9ImJvbGQiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiI+V29uZGVyZnVsPC90ZXh0Pjwvc3ZnPg==',
        description: "Accept instant bank payments from your online checkout with the Wonderful One API.",
    },
    {
        id: "xero",
        name: "Xero",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMTAwIDMwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iMzAiIGZpbGw9IiMxM0I1RkYiIHJ4PSI1Ii8+PHRleHQgeD0iNTAiIHk9IjIwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1zaXplPSIxNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiI+eGVybzwvdGV4dD48L3N2Zz4=',
        description: "Xero is a cloud-based accounting software platform for small and medium-sized businesses.",
    },
    {
        id: "quickbooks",
        name: "QuickBooks",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMTAwIDMwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iMzAiIGZpbGw9IiMwMDc3QzUiIHJ4PSI1Ii8+PHRleHQgeD0iNTAiIHk9IjIwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1zaXplPSIxMiIgZm9udC13ZWlnaHQ9ImJvbGQiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiI+UXVpY2tCb29rczwvdGV4dD48L3N2Zz4=',
        description: "QuickBooks is an accounting software package developed by Intuit for small businesses.",
    },
    {
        id: "samara",
        name: "Samsara",
        image: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgMTAwIDMwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iMzAiIGZpbGw9IiNGRjY2MDAiIHJ4PSI1Ii8+PHRleHQgeD0iNTAiIHk9IjIwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1zaXplPSIxMiIgZm9udC13ZWlnaHQ9ImJvbGQiIGZvbnQtZmFtaWx5PSJBcmlhbCwgc2Fucy1zZXJpZiI+U2Ftc2FyYTwvdGV4dD48L3N2Zz4=',
        description: "Samsara provides IoT solutions to help businesses manage their fleet, logistics, and operations.",
    },
];

export default function IntegrationsPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab, setActiveTab] = useState("all");
    const [wonderfulModalOpen, setWonderfulModalOpen] = useState(false);
    const [stripeConfigModalOpen, setStripeConfigModalOpen] = useState(false);

    // React Query hooks
    const queryClient = useQueryClient();
    const { data: stripeStatus, isLoading: stripeLoading, refetch: refetchStripeStatus } = useStripeConnectionStatus();
    const { data: stripeManualStatus, isLoading: stripeManualLoading } = useStripeManualConnectionStatus();
    const { data: wonderfulStatus, isLoading: wonderfulLoading } = useWonderfulConnectionStatus();

    // Mutations
    const stripeConnect = useStripeConnect();
    const stripeDisconnect = useStripeDisconnect();
    const stripeManualDisconnect = useStripeManualDisconnect();
    const wonderfulDisconnect = useWonderfulDisconnect();
    const updateActiveStatus = useUpdateIntegrationActiveStatus();

    // Build integrations with real status
    const integrations: IntegrationType[] = baseIntegrations.map(integration => {
        let connected = false;
        let active = false;

        if (integration.id === "stripe") {
            connected = stripeStatus?.connected || false;
            active = stripeStatus?.active || false;
        } else if (integration.id === "stripe-config") {
            connected = stripeManualStatus?.connected || false;
            active = stripeManualStatus?.active || false;
        } else if (integration.id === "wonderful") {
            connected = wonderfulStatus?.connected || false;
            active = wonderfulStatus?.active || false;
        }

        return { ...integration, connected, active };
    });

    // Handle OAuth callback fallback (if redirected directly here)
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const stripeParam = urlParams.get('stripe');

        if (stripeParam) {
            // Clear URL parameters
            window.history.replaceState({}, '', '/tms/integrations');

            if (stripeParam === "connected") {
                toast.success("Stripe connected successfully!");
                // Invalidate all integration-related queries to fetch fresh data
                queryClient.invalidateQueries({ queryKey: ["integrations"] });
                // Also force refetch of stripe status
                refetchStripeStatus();
            } else if (stripeParam === "error") {
                const message = urlParams.get("message");
                toast.error(message || "Failed to connect Stripe");
            }
        }
    }, [queryClient, refetchStripeStatus]);

    const handleConnect = async (integration: IntegrationType) => {
        if (integration.id === "stripe") {
            stripeConnect.mutate();
        } else if (integration.id === "stripe-config") {
            setStripeConfigModalOpen(true);
        } else if (integration.id === "wonderful") {
            setWonderfulModalOpen(true);
        } else {
            toast.info(`${integration.name} integration coming soon!`);
        }
    };

    const handleDisconnect = async (integration: IntegrationType) => {
        if (integration.id === "stripe") {
            stripeDisconnect.mutate();
        } else if (integration.id === "stripe-config") {
            stripeManualDisconnect.mutate();
        } else if (integration.id === "wonderful") {
            wonderfulDisconnect.mutate();
        } else {
            toast.info(`${integration.name} integration coming soon!`);
        }
    };

    const handleActiveToggle = async (integration: IntegrationType) => {
        if (!integration.connected) {
            toast.error("Connect the integration first before activating it");
            return;
        }

        updateActiveStatus.mutate({
            integrationId: integration.id,
            active: !integration.active
        });
    };



    const filteredIntegrations = integrations.filter((integration) => {
        const matchesSearch = integration.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus =
            activeTab === "all" ||
            (activeTab === "active" && integration.active) ||
            (activeTab === "inactive" && !integration.active);
        return matchesSearch && matchesStatus;
    });

    return (
        <>
            <div className="p-4 md:p-6">
                {/* Search + Filter */}
                <div className="mb-6 flex flex-col items-center justify-between gap-4 md:flex-row">
                    <div className="relative w-full md:max-w-xs">
                        <Search className="text-muted-foreground absolute top-1/2 left-2 h-4 w-4 -translate-y-1/2" />
                        <Input
                            type="search"
                            placeholder="Search"
                            className="pl-8"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                        <TabsList>
                            <TabsTrigger value="all">All</TabsTrigger>
                            <TabsTrigger value="active">Active</TabsTrigger>
                            <TabsTrigger value="inactive">Inactive</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>

                {/* integrations */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredIntegrations.map((integration) => {
                        const isLoading = (integration.id === "stripe" && (stripeLoading || stripeConnect.isPending || stripeDisconnect.isPending)) ||
                            (integration.id === "stripe-config" && (stripeManualLoading || stripeManualDisconnect.isPending)) ||
                            (integration.id === "wonderful" && (wonderfulLoading || wonderfulDisconnect.isPending)) ||
                            updateActiveStatus.isPending;

                        return (
                            <Card key={integration.id} className="h-full flex flex-col gap-2 py-3 justify-between border shadow-sm">
                                <div className="flex flex-col gap-4 px-6 py-4 flex-1">
                                    <div className="w-12 h-12 flex items-center justify-center">
                                        {integration.image ? (
                                            <img
                                                src={integration.image}
                                                alt={integration.name}
                                                className="w-full h-full object-contain"
                                            />
                                        ) : (
                                            <Avatar>
                                                <AvatarFallback>
                                                    {integration.name
                                                        .split(" ")
                                                        .map((word) => word[0])
                                                        .join("")
                                                        .toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-semibold">{integration.name}</h3>
                                        <p className="text-muted-foreground text-sm">{integration.description}</p>
                                    </div>

                                    {/* Connection Status */}
                                    <div className="flex items-center gap-2">
                                        <div className={`h-2 w-2 rounded-full ${integration.connected ? 'bg-green-500' : 'bg-gray-400'}`} />
                                        <span className="text-sm text-muted-foreground">
                                            {integration.connected ? 'Connected' : 'Not Connected'}
                                        </span>
                                    </div>
                                </div>

                                <Separator />

                                {/* Connect/Disconnect Buttons */}
                                <div className="px-6 py-2">
                                    <div className="flex items-center justify-between gap-2">
                                        {integration.connected ? (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleDisconnect(integration)}
                                                disabled={isLoading}
                                                className="flex items-center gap-2"
                                            >
                                                <PlugZap className="h-4 w-4" />
                                                Disconnect
                                            </Button>
                                        ) : (
                                            <Button
                                                variant="default"
                                                size="sm"
                                                onClick={() => handleConnect(integration)}
                                                disabled={isLoading}
                                                className="flex items-center gap-2"
                                            >
                                                <Plug className="h-4 w-4" />
                                                Connect
                                            </Button>
                                        )}

                                    </div>
                                </div>

                                <Separator />

                                {/* Active/Inactive Toggle */}
                                <div className="flex items-center justify-between px-6 py-2">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium">
                                            {integration.active ? 'Active' : 'Inactive'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {integration.connected ?
                                                (integration.active ? 'Integration is currently active' : 'Integration is paused') :
                                                'Connect first to activate'
                                            }
                                        </span>
                                    </div>
                                    <Switch
                                        checked={integration.active}
                                        disabled={isLoading || !integration.connected}
                                        onCheckedChange={() => handleActiveToggle(integration)}
                                    />
                                </div>
                            </Card>
                        );
                    })}
                    {filteredIntegrations.length === 0 && (
                        <div className="col-span-full text-center text-muted-foreground py-12">
                            No integrations found.
                        </div>
                    )}
                </div>
            </div>

            {/* Wonderful Modal */}
            <WonderfulModal
                open={wonderfulModalOpen}
                onOpenChange={setWonderfulModalOpen}
            />

            {/* Stripe Config Modal */}
            <StripeConfigModal
                open={stripeConfigModalOpen}
                onOpenChange={setStripeConfigModalOpen}
            />
        </>
    );
}