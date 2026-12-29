import { cn } from "cn";

/** A placeholder shape. Rounded like a line of text unless told otherwise. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("skeleton rounded-full", className)}
      {...props}
    />
  );
}

export { Skeleton };
