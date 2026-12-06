import type { KanbanColumnData } from "@/examples/kanban";
import { KanbanColumn } from "@/examples/kanban";

const column: KanbanColumnData = {
  id: "in-review",
  title: "In review",
  colorClass: "bg-emerald-500",
  deals: [
    {
      id: "cedar-and-stone",
      company: "Cedar & Stone",
      opportunity: "Customer portal",
      industry: "Services",
      avatar: "/avatars/female-l-3.avif",
      initials: "CS",
      probability: 47,
      location: "Denver, CO",
      region: "NA-Central",
      closeDate: "Jan 15, 2027",
      amount: 32_500,
      label: "Needs review",
      forecast: "Follow-up scheduled",
    },
  ],
};

export function KanbanSingle() {
  return (
    <div className="flex w-full justify-center">
      <div className="w-full max-w-90">
        <KanbanColumn column={column} />
      </div>
    </div>
  );
}
