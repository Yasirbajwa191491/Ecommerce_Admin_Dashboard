
export const toUrlParam = (item: string): string => {
    return item.toLowerCase().replace(/\s+/g, '-');
};

export const fromUrlParam = (param: string): string => {
    return param.split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};


export type SettingsSectionParam =
    | 'operator-settings'
    | 'journey-type'
    | 'luggage-type'
    | 'vehicle-types'
    | 'vehicle-classes'
    | 'sources'
    | 'email-templates'
    | 'new-nominal-codes'
    | 'decline-reasons';

export const isValidSettingsParam = (param: string): param is SettingsSectionParam => {
    const validParams: SettingsSectionParam[] = [
        'operator-settings',
        'journey-type',
        'luggage-type',
        'vehicle-types',
        'vehicle-classes',
        'sources',
        'email-templates',
        'new-nominal-codes',
        'decline-reasons'
    ];
    return validParams.includes(param as SettingsSectionParam);
};