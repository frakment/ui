import { Slider } from "@/components/ui/slider";

export function SliderSkeletonDemo() {
  return <Slider className="w-60" defaultValue={[75]} max={100} step={1} />;
}
