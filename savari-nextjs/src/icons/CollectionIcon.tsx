const CollectionIcon = (props: any) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={17}
        height={16}
        fill="none"
        {...props}
    >
        <mask
            id="a"
            width={17}
            height={16}
            x={0}
            y={0}
            maskUnits="userSpaceOnUse"
            style={{
                maskType: "luminance",
            }}
        >
            <path fill="#fff" d="M.5 0v16h16V0H.5Z" opacity={0.99} />
        </mask>
        <g stroke="#486BED" strokeWidth={1.25} mask="url(#a)">
            <path
                strokeLinejoin="round"
                d="M11.167 8V6.667a2.667 2.667 0 0 0-5.334 0V8c0 .368.299.667.667.667.368 0 .667.298.667.666v2a1.333 1.333 0 1 0 2.666 0v-2c0-.368.299-.666.667-.666A.667.667 0 0 0 11.167 8Z"
                opacity={0.99}
            />
            <path
                strokeLinejoin="round"
                d="M9.833 2.666a1.333 1.333 0 1 1-2.666 0 1.333 1.333 0 0 1 2.666 0Z"
                opacity={0.99}
            />
            <path
                strokeLinecap="round"
                d="M9.833 10.716c2.672.202 4.667.998 4.667 1.95 0 1.105-2.686 2-6 2s-6-.895-6-2c0-.952 1.995-1.748 4.667-1.95"
                opacity={0.99}
            />
        </g>
    </svg>
)
export default CollectionIcon
