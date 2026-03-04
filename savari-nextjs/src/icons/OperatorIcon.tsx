const OperatorIcon = (props: any) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={25}
        height={24}
        fill="none"
        {...props}
    >
        <path
            stroke="#000"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12.5 12h.01M16.5 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M22.5 13a18.15 18.15 0 0 1-20 0"
        />
        <path
            stroke="#000"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M20.5 6h-16a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Z"
        />
    </svg>
)
export default OperatorIcon
