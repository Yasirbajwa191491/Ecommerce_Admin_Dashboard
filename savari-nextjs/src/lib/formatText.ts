
export const formatPhoneNumber = (value: string) => {
    const numbers = value.replace(/\D/g, "")

    if (numbers.length === 0) return ""
    if (numbers.length <= 1) return `+${numbers}`
    if (numbers.length <= 4) return `+${numbers.slice(0, 1)} (${numbers.slice(1)}`


    const areaCode = numbers.slice(1, 4)
    const firstPart = numbers.slice(4, 7)
    const remainingDigits = numbers.slice(7)

    if (!firstPart) return `+${numbers.slice(0, 1)} (${areaCode})`
    if (!remainingDigits) return `+${numbers.slice(0, 1)} (${areaCode}) ${firstPart}`
    return `+${numbers.slice(0, 1)} (${areaCode}) ${firstPart}-${remainingDigits}`
}
