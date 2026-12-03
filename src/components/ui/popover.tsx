"use client";
import * as React from "react";
import { Popover as P } from "radix-ui";
import { cn } from "@/lib/utils";

const Popover = P.Root;
const PopoverTrigger = P.Trigger;
function PopoverContent({ className, align = "end", sideOffset = 8, ...props }: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={sideOffset}
        className={cn("z-50 w-80 rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg outline-none", className)}
        {...props}
      />
    </P.Portal>
  );
}
export { Popover, PopoverTrigger, PopoverContent };
