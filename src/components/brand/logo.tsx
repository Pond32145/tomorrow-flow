import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("size-5", className)}
      aria-hidden="true"
    >
      <path
        d="M7 17C7 17 10.5 17 12.5 12.5C14.5 8 16 8 16 8"
        stroke="currentColor"
        className="text-accent"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M16 8C16 8 19 8 21.2 14.5C23.4 21 25 22.5 25 22.5"
        stroke="currentColor"
        className="text-accent"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="7" cy="17" r="2.2" className="fill-foreground" />
      <circle cx="16" cy="8" r="2.2" className="fill-accent" />
      <circle cx="25" cy="22.5" r="2.2" className="fill-foreground" />
    </svg>
  );
}
