const VehicleIcon = (props: any) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={16}
        height={16}
        fill="none"
        {...props}
    >
        <path
            stroke="#171717"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12.667 11.333H14c.4 0 .667-.267.667-.667v-2c0-.6-.467-1.133-1-1.267-1.2-.333-3-.733-3-.733S9.8 5.733 9.2 5.133c-.333-.267-.733-.467-1.2-.467H3.333c-.4 0-.733.267-.933.6l-.933 1.933a2.467 2.467 0 0 0-.134.8v2.667c0 .4.267.667.667.667h1.333"
        />
        <path
            stroke="#171717"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4.667 12.667a1.333 1.333 0 1 0 0-2.667 1.333 1.333 0 0 0 0 2.667ZM6 11.334h4M11.333 12.667a1.333 1.333 0 1 0 0-2.667 1.333 1.333 0 0 0 0 2.667Z"
        />
    </svg>
)
export default VehicleIcon
