export type Task = {
  text: string;
  href: string;
  days?: number;
  /** Marks a deadline that passed earlier today, which `days` alone can't show. */
  overdue?: boolean;
};
export const filters = ["All", "Overdue", "Next 7 days", "Later", "No date"] as const;
export type Filter = typeof filters[number];

export function bucket({ days, overdue }: Task): Filter {
  if (days === undefined) return "No date";
  if (overdue || days < 0) return "Overdue";
  return days < 7 ? "Next 7 days" : "Later";
}

export function byDeadline(a: Task, b: Task) {
  // One that passed earlier today sorts after yesterday's and before anything still due today.
  const order = ({ days, overdue }: Task) => days === undefined ? Number.MAX_SAFE_INTEGER : overdue && days === 0 ? -0.5 : days;
  return order(a) - order(b);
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
