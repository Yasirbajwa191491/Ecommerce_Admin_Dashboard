declare module 'country-currency-map' {
    const countryCurrencyMap: {
        getCountry: (countryCode: string) => { code: string; currency: string } | undefined;
    };
    export default countryCurrencyMap;
} 