import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface UseNavigationBlockOptions {
    hasUnsavedChanges: boolean;
    onNavigationAttempt?: () => void;
    confirmMessage?: string;
}

export function useNavigationBlock({
    hasUnsavedChanges,
    onNavigationAttempt,
    confirmMessage = "You have unsaved changes. Are you sure you want to leave?"
}: UseNavigationBlockOptions) {
    const router = useRouter();
    const isNavigatingRef = useRef(false);
    const navigationAttemptCountRef = useRef(0);

    useEffect(() => {
        if (!hasUnsavedChanges) {
            // Reset counter when no unsaved changes
            navigationAttemptCountRef.current = 0;
            return;
        }

        // Show cool animated toast message
        const showCoolMessage = () => {
            // Create a modern notification popup
            const popup = document.createElement('div');
            popup.innerHTML = `
                <div style="
                    position: fixed;
                    bottom: 90px;
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(0, 0, 0, 0.85);
                    color: #ffffff;
                    padding: 16px 24px;
                    border-radius: 25px;
                    box-shadow: 0 12px 40px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.1);
                    z-index: 10000;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    font-size: 15px;
                    font-weight: 500;
                    text-align: center;
                    animation: slideUpFade 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
                    backdrop-filter: blur(20px) saturate(180%);
                    border: 1px solid rgba(255,255,255,0.1);
                    max-width: 320px;
                    min-width: 280px;
                    pointer-events: none;
                ">
                    <div style="display: flex; align-items: center; gap: 12px; justify-content: center;">
                        <div style="
                            width: 24px;
                            height: 24px;
                            border-radius: 50%;
                            background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            font-size: 12px;
                            animation: pulse 2s infinite;
                        ">⚠️</div>
                        <div style="flex: 1;">
                            <div style="font-weight: 600; margin-bottom: 2px;">Navigation Blocked</div>
                            <div style="font-size: 13px; opacity: 0.8; color: #e0e0e0;">Save your changes first</div>
                        </div>
                        <div style="font-size: 18px;">💾</div>
                    </div>
                    
                    <div style="
                        position: absolute;
                        bottom: -6px;
                        left: 50%;
                        transform: translateX(-50%);
                        width: 12px;
                        height: 12px;
                        background: rgba(0, 0, 0, 0.85);
                        border: 1px solid rgba(255,255,255,0.1);
                        border-top: none;
                        border-left: none;
                        transform: translateX(-50%) rotate(45deg);
                    "></div>
                </div>
            `;

            // Add CSS animation
            if (!document.getElementById('modern-popup-styles')) {
                const styles = document.createElement('style');
                styles.id = 'modern-popup-styles';
                styles.textContent = `
                    @keyframes slideUpFade {
                        0% {
                            transform: translateX(-50%) translateY(30px) scale(0.9);
                            opacity: 0;
                        }
                        100% {
                            transform: translateX(-50%) translateY(0px) scale(1);
                            opacity: 1;
                        }
                    }
                    @keyframes modernFadeOut {
                        0% {
                            transform: translateX(-50%) translateY(0px) scale(1);
                            opacity: 1;
                        }
                        100% {
                            transform: translateX(-50%) translateY(-20px) scale(0.95);
                            opacity: 0;
                        }
                    }
                    @keyframes pulse {
                        0%, 100% {
                            transform: scale(1);
                        }
                        50% {
                            transform: scale(1.1);
                        }
                    }
                `;
                document.head.appendChild(styles);
            }

            document.body.appendChild(popup);

            // Remove after 3 seconds with fade out animation
            setTimeout(() => {
                const messageDiv = popup.firstElementChild as HTMLElement;
                messageDiv.style.animation = 'modernFadeOut 0.4s ease-out forwards';
                setTimeout(() => {
                    if (popup.parentNode) {
                        popup.parentNode.removeChild(popup);
                    }
                }, 400);
            }, 3000);
        };

        // Handle browser navigation (refresh, close tab) - keep this for browser safety
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
            return "You have unsaved changes. Are you sure you want to leave?";
        };

        // Handle browser back/forward buttons
        const handlePopState = (e: PopStateEvent) => {
            if (isNavigatingRef.current) return;

            // Always block - no dialog
            e.preventDefault();
            window.history.pushState(null, '', window.location.href);

            // Increment counter and check
            navigationAttemptCountRef.current++;

            // Just trigger wiggle
            onNavigationAttempt?.();

            // Show cool message after 3 attempts
            if (navigationAttemptCountRef.current >= 3) {
                showCoolMessage();
                navigationAttemptCountRef.current = 0; // Reset counter
            }
        };

        // Simple click handler - only for navigation links
        const handleClick = (e: Event) => {
            if (isNavigatingRef.current) return;

            const target = e.target as HTMLElement;
            if (!target) return;

            // Only check for actual navigation links
            const link = target.closest('a[href]');
            if (!link) return;

            const href = link.getAttribute('href');

            // Only block real navigation URLs (not hash links, mailto, etc.)
            // And exclude dropdown/popover content
            const isNavigation = href &&
                href !== '#' &&
                !href.startsWith('javascript:') &&
                !href.startsWith('mailto:') &&
                !href.startsWith('tel:') &&
                // Don't block if it's inside dropdown/popover content
                !link.closest('[data-radix-popper-content-wrapper]') &&
                !link.closest('[role="menu"]') &&
                !link.closest('[role="menubar"]') &&
                !link.closest('[role="listbox"]') &&
                !link.closest('[data-slot="dropdown-menu-content"]') &&
                !link.closest('[data-slot="popover-content"]');

            if (isNavigation) {
                // Silently block navigation
                e.preventDefault();
                e.stopPropagation();

                // Increment counter
                navigationAttemptCountRef.current++;

                // Just trigger wiggle - no alert
                onNavigationAttempt?.();

                // Show cool message after 3 attempts
                if (navigationAttemptCountRef.current >= 3) {
                    showCoolMessage();
                    navigationAttemptCountRef.current = 0; // Reset counter
                }

                return false;
            }
        };

        // Add event listeners
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('popstate', handlePopState);
        document.addEventListener('click', handleClick, true);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('popstate', handlePopState);
            document.removeEventListener('click', handleClick, true);
        };
    }, [hasUnsavedChanges, onNavigationAttempt, confirmMessage]);

    // Allow programmatic navigation when needed (for after saving)
    const allowNavigation = (callback: () => void) => {
        isNavigatingRef.current = true;
        // Reset counter when navigation is allowed
        navigationAttemptCountRef.current = 0;
        try {
            callback();
        } finally {
            setTimeout(() => { isNavigatingRef.current = false; }, 100);
        }
    };

    return { allowNavigation };
} 