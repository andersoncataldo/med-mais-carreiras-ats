import { brand } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface LogoBadgeProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-10 w-10 rounded-xl p-1.5",
  md: "h-12 w-12 rounded-2xl p-2",
  lg: "h-16 w-16 rounded-2xl p-2.5",
};

export function LogoBadge({ size = "md", className }: LogoBadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-[#e2e8f0] bg-[#f8fafc] shadow-xs",
        sizeClasses[size],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={brand.logoPath}
        alt={brand.companyName}
        className="h-full w-full object-contain"
      />
    </div>
  );
}
