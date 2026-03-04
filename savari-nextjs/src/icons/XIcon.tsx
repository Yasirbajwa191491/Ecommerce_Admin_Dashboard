const XIcon = (props: any) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={16}
        height={16}
        fill="none"
        {...props}
    >
        <g clipPath="url(#a)">
            <path
                stroke="#171717"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.33}
                d="m10 6-4 4m0-4 4 4M2.567 5.747a2.667 2.667 0 0 1 3.186-3.18 2.667 2.667 0 0 1 4.494 0 2.667 2.667 0 0 1 3.187 3.187 2.666 2.666 0 0 1 0 4.493 2.667 2.667 0 0 1-3.18 3.187 2.667 2.667 0 0 1-4.5 0 2.667 2.667 0 0 1-3.187-3.18 2.667 2.667 0 0 1 0-4.507Z"
            />
        </g>
        <defs>
            <clipPath id="a">
                <path fill="#fff" d="M0 0h16v16H0z" />
            </clipPath>
        </defs>
    </svg>
)
export default XIcon
