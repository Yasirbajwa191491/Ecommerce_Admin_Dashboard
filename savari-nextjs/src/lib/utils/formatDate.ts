export const formatDate = (date: Date | string | null | undefined): string => {
    if (!date) return '';

    try {
        // If it's a string, try to convert it to a Date
        const dateObj = typeof date === 'string' ? new Date(date) : date;

        // Check if the date is valid
        if (isNaN(dateObj.getTime())) {
            return '';
        }

        return new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }).format(dateObj);
    } catch (error) {
        return '';
    }
}; 