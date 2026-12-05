"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";

export function ShimmerOnce() {
  const [key, setKey] = React.useState(0);

  return (
    <div className="flex flex-col items-center gap-4">
      <Shimmer
        className="text-muted-foreground text-sm [animation-iteration-count:1]"
        key={key}
      >
        Generating response&hellip;
      </Shimmer>
      <Button
        onClick={() => setKey((value) => value + 1)}
        size="sm"
        variant="outline"
      >
        Replay
      </Button>
    </div>
  );
}
