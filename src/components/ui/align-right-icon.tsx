import type { SVGProps } from "react";

export function AlignRightIcon({
  size = 24,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.15"
      >
        <path className="jg-align-bar jg-align-bar-1" d="M20 5h-13" />
        <path className="jg-align-bar jg-align-bar-2" d="M20 10h-10" />
        <path className="jg-align-bar jg-align-bar-3" d="M20 15h-16" />
        <path className="jg-align-bar jg-align-bar-4" d="M20 20h-13" />
      </g>
    </svg>
  );
}

export default AlignRightIcon;
