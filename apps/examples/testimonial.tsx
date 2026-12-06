import { Verified } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const testimonials = [
  {
    avatar: "/avatars/male-l.avif",
    fallback: "AM",
    handle: "@alexmorgan",
    name: "Alex Morgan",
    quote:
      "The thoughtful details made this feel easy to use from the very first day.",
  },
  {
    avatar: "/avatars/female-l-1.avif",
    fallback: "JL",
    handle: "@jamielee",
    name: "Jamie Lee",
    quote:
      "We found the pieces we needed and made them fit our product in no time.",
  },
  {
    avatar: "/avatars/female-l-2.avif",
    fallback: "SR",
    handle: "@samrivera",
    name: "Sam Rivera",
    quote:
      "A clean starting point that still gives our team room to make it our own.",
  },
  {
    avatar: "/avatars/female-l-3.avif",
    fallback: "TC",
    handle: "@taylorchen",
    name: "Taylor Chen",
    quote:
      "The components feel consistent, accessible, and refreshingly straightforward.",
  },
  {
    avatar: "/avatars/male-r.avif",
    fallback: "JR",
    handle: "@jordanreed",
    name: "Jordan Reed",
    quote:
      "It gave us a solid foundation without getting in the way of our own design.",
  },
  {
    avatar: "/avatars/female-l-1.avif",
    fallback: "MK",
    handle: "@mika.kim",
    name: "Mika Kim",
    quote:
      "Everything feels considered, from the small interactions to the overall consistency.",
  },
];

export function Testimonial() {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-1.5 md:grid-cols-2">
      {testimonials.map((testimonial) => (
        <Card className="w-full px-3 py-6" key={testimonial.handle}>
          <CardContent className="space-y-5">
            <blockquote className="text-sm">{testimonial.quote}</blockquote>
            <div className="flex items-center gap-3">
              <Avatar aria-hidden="true" className="h-9 w-9">
                {testimonial.avatar && <AvatarImage src={testimonial.avatar} />}
                <AvatarFallback>{testimonial.fallback}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium">{testimonial.name}</p>
                  <Tooltip>
                    <TooltipTrigger aria-label="Verified account">
                      <Verified className="h-4 w-4 fill-blue-500 text-transparent [&>path:last-child]:fill-none [&>path:last-child]:stroke-white" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-muted-foreground" side="top">
                      This account is verified.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-muted-foreground text-xs">
                  {testimonial.handle}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
