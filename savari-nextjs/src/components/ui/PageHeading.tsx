export default function PageHeading({ heading }: { heading: string }) {
    return (
        <p className="text-xl text-black font-semibold"> {heading} </p>
    );
}