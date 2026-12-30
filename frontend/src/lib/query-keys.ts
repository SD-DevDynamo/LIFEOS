export const qk = {
  dashboard: ["dashboard"] as const,
  water: (from: string, to: string) => ["water", from, to] as const,
  waterAll: ["water"] as const,
  sleep: ["sleep"] as const,
  mood: ["mood"] as const,
  tasks: (view: string) => ["tasks", view] as const,
  tasksAll: ["tasks"] as const,
  habits: (archived: boolean) => ["habits", archived] as const,
  habitsAll: ["habits"] as const,
};
