import { Verified } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function TestimonialAdditional() {
  return (
    <Card className="w-full max-w-md px-3 py-6">
      <CardContent className="space-y-5">
        <blockquote className="text-sm">
          The small details make this feel polished while leaving plenty of room
          for our own ideas.
        </blockquote>
        <div className="flex items-center gap-3">
          <Avatar aria-hidden="true" className="h-9 w-9">
            <AvatarImage src="/avatars/female-l-2.avif" />
            <AvatarFallback>MK</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-1">
              <p className="text-sm font-medium">Mika Kim</p>
              <Tooltip>
                <TooltipTrigger aria-label="Verified account">
                  <Verified className="h-4 w-4 fill-blue-500 text-transparent [&>path:last-child]:fill-none [&>path:last-child]:stroke-white" />
                </TooltipTrigger>
                <TooltipContent className="bg-muted-foreground" side="top">
                  This account is verified.
                </TooltipContent>
              </Tooltip>
            </div>
            <p className="text-muted-foreground text-xs">@mika.kim</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
