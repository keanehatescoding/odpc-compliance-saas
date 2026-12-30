export type Task = { text: string; href: string; days?: number };
export const filters = ["All", "Overdue", "Next 7 days", "Later", "No date"] as const;
export type Filter = typeof filters[number];

export function bucket({ days }: Task): Filter {
  if (days === undefined) return "No date";
  if (days < 0) return "Overdue";
  return days < 7 ? "Next 7 days" : "Later";
}

export function byDeadline(a: Task, b: Task) {
  return (a.days ?? Number.MAX_SAFE_INTEGER) - (b.days ?? Number.MAX_SAFE_INTEGER);
}

const taskViews: Record<Filter, string> = {
  All: "", Overdue: "overdue", "Next 7 days": "soon", Later: "later", "No date": "undated",
};

export function taskFilter(view: string | string[] | undefined): Filter {
  return filters.find(label => taskViews[label] === view) ?? "All";
}

export function taskHref(label: Filter) {
  return "/dashboard" + (taskViews[label] ? "?tasks=" + taskViews[label] : "") + "#tasks";
}
