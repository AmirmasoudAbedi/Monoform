export default function BrandMark({ size = 20 }) {
  return (
    <img
      className="brand-logo-image"
      src="/monoform-logo.svg"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  );
}
