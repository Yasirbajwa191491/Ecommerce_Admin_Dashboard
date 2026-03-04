"use client";

import { useEffect, useState } from 'react';
import { useAuthUser } from './queries/use-auth';

type FeatureFlags = {
    isDeveloperMode?: boolean;
};

const defaultFlags: FeatureFlags = {
    isDeveloperMode: false,
};

const developerEmails = [
    'test@savari.io',
    'romi@savari.io',
    'nabeel.ahmad@savari.io',
    'usman@savari.io',
    'yasirsohail191491@gmail.com',
    'dev@savari.io',
    'yasir.sohail@savari.io'
];

export function useFeatureFlags() {
    const user = useAuthUser();
    const [flags, setFlags] = useState<FeatureFlags>(defaultFlags);

    useEffect(() => {
        if (user?.email) {
            setFlags({
                isDeveloperMode: developerEmails.includes(user.email.toLowerCase()),
            });
        } else {
            setFlags(defaultFlags);
        }
    }, [user?.email]);

    return flags;
}