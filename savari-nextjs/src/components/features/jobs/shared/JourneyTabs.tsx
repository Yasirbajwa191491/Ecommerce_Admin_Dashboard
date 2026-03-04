"use client";

import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "~/components/ui/hover-card";

interface JourneyTabsProps {
    journeys: any[];
    activeJourneyIndex: number;
    onJourneyClick: (index: number) => void;
    onAddJourney: () => void;
    form: any;
}

export default function JourneyTabs({
    journeys,
    activeJourneyIndex,
    onJourneyClick,
    onAddJourney,
    form
}: JourneyTabsProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const [visibleCount, setVisibleCount] = useState(journeys.length);
    const [containerWidth, setContainerWidth] = useState(0);

    // Calculate how many tabs can fit in the available width
    const calculateVisibleTabs = () => {
        if (!containerRef.current || !tabsRef.current) return;

        const container = containerRef.current;
        const tabs = tabsRef.current;

        // Get container width minus padding and add journey button width
        const addButtonWidth = 120; // Approximate width of "Add Journey" button
        const dropdownButtonWidth = 40; // Width of dropdown button
        const gap = 4; // Gap between buttons
        const padding = 8; // Container padding

        let availableWidth = container.offsetWidth - addButtonWidth - padding * 2;
        availableWidth = availableWidth - 100;
        // Create temporary buttons to measure their widths
        const tempContainer = document.createElement('div');
        tempContainer.style.position = 'absolute';
        tempContainer.style.visibility = 'hidden';
        tempContainer.style.top = '-9999px';
        tempContainer.className = 'flex gap-1';
        document.body.appendChild(tempContainer);

        let totalWidth = 0;
        let count = 0;

        // Measure each journey tab
        for (let i = 0; i < journeys.length; i++) {
            const journey = form.watch(`journeys.${i}`);
            const journeyName = journey?.name || `Journey ${i + 1}`;

            // Create temporary button to measure width
            const tempButton = document.createElement('button');
            tempButton.className = 'text-base font-medium transition-all bg-transparent text-gray-600 hover:bg-white/50 px-3 py-2 rounded whitespace-nowrap';
            tempButton.textContent = journeyName;
            tempContainer.appendChild(tempButton);

            const buttonWidth = tempButton.offsetWidth + gap;

            // Check if adding this button would exceed available width
            // Reserve space for dropdown button if we have more tabs
            const reserveDropdown = (i < journeys.length - 1) ? dropdownButtonWidth + gap : 0;

            if (totalWidth + buttonWidth + reserveDropdown <= availableWidth) {
                totalWidth += buttonWidth;
                count++;
            } else {
                break;
            }
        }

        document.body.removeChild(tempContainer);

        // Ensure we show at least 1 tab
        setVisibleCount(Math.max(1, count));
    };

    // Handle resize and initial calculation
    useEffect(() => {
        const handleResize = () => {
            setTimeout(calculateVisibleTabs, 0);
        };

        // Initial calculation
        calculateVisibleTabs();

        // Listen for window resize
        window.addEventListener('resize', handleResize);

        // Use ResizeObserver if available for container resize
        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
            const resizeObserver = new ResizeObserver(handleResize);
            resizeObserver.observe(containerRef.current);

            return () => {
                window.removeEventListener('resize', handleResize);
                resizeObserver.disconnect();
            };
        }

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, [journeys.length]);

    // Recalculate when journeys change
    useEffect(() => {
        calculateVisibleTabs();
    }, [journeys.length, form.watch("journeys")]);

    const visibleJourneys = journeys.slice(0, visibleCount);
    const hiddenJourneys = journeys.slice(visibleCount);
    const hasMoreJourneys = journeys.length > visibleCount;

    return (
        <section className="bg-slate-100 justify-between flex rounded-2xl p-1 mb-6" ref={containerRef}>
            <div className="flex gap-1 flex-wrap items-center" ref={tabsRef}>
                {/* Visible journey tabs */}
                {visibleJourneys.map((_, i: number) => {
                    const journey = form.watch(`journeys.${i}`);
                    return (
                        <Button
                            key={`journey-${i}`}
                            className={`text-base font-medium transition-all whitespace-nowrap ${activeJourneyIndex === i
                                ? "bg-white text-black shadow-sm"
                                : "bg-transparent text-gray-600 hover:bg-white/50"
                                }`}
                            onClick={() => onJourneyClick(i)}
                        >
                            {journey?.name ? (
                                <span className="text-base font-medium">{journey?.name}</span>
                            ) : (
                                <span className="text-base font-medium">Journey {i + 1}</span>
                            )}
                        </Button>
                    );
                })}

                {/* Hover card for additional journeys */}
                {hasMoreJourneys && (
                    <HoverCard>
                        <HoverCardTrigger asChild>
                            <Button
                                variant="ghost"
                                className="text-base text-gray-600 font-medium hover:bg-gray-100 p-2 flex-shrink-0"
                            >
                                <ChevronDownIcon className="h-4 w-4" />
                            </Button>
                        </HoverCardTrigger>
                        <HoverCardContent className="w-64 p-2">
                            <div className="space-y-1">
                                <div className="font-medium text-sm text-gray-700 px-2 py-1">
                                    More Journey
                                </div>
                                {hiddenJourneys.map((_, i: number) => {
                                    const journeyIndex = i + visibleCount;
                                    const journey = form.watch(`journeys.${journeyIndex}`);
                                    return (
                                        <Button
                                            key={`hidden-journey-${journeyIndex}`}
                                            variant="ghost"
                                            className={`w-full justify-start text-sm font-medium transition-all ${activeJourneyIndex === journeyIndex
                                                ? "bg-gray-100 text-black"
                                                : "text-gray-600 hover:bg-gray-50"
                                                }`}
                                            onClick={() => onJourneyClick(journeyIndex)}
                                        >
                                            {journey?.name ? (
                                                <span>{journey?.name}</span>
                                            ) : (
                                                <span>Journey {journeyIndex + 1}</span>
                                            )}
                                        </Button>
                                    );
                                })}
                            </div>
                        </HoverCardContent>
                    </HoverCard>
                )}
            </div>
            <div>
                <Button variant="ghost" className="text-base text-black font-medium cursor-pointer" onClick={onAddJourney}>
                    <PlusIcon />
                    Add Journey
                </Button>
            </div>
        </section>
    );
} 