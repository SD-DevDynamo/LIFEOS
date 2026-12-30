export const SESSION_COOKIE = "lifeos_session";

export const MODULES = [
  "health",
  "money",
  "tasks",
  "study",
  "habits",
  "mood",
  "goals",
  "gym",
  "cycle",
  "diary",
  "library",
] as const;
export type ModuleKey = (typeof MODULES)[number];

export const MODULE_LABELS: Record<ModuleKey, string> = {
  health: "Health",
  money: "Money",
  tasks: "Tasks",
  study: "Study",
  habits: "Habits",
  mood: "Mood",
  goals: "Goals",
  gym: "Gym",
  cycle: "Cycle care",
  diary: "Diary",
  library: "Library",
};

export const MODULE_DESCRIPTIONS: Record<ModuleKey, string> = {
  health: "Sleep, water, exercise and weight",
  money: "Spending, income, budgets and savings",
  tasks: "To-dos and reminders",
  study: "Focus timer and study sessions",
  habits: "Daily habits and streaks",
  mood: "Mood check-ins and a short journal",
  goals: "Personal goals with milestones",
  gym: "Workouts, sets and personal bests",
  cycle: "Period tracking for you or a loved one",
  diary: "A private place to write",
  library: "Ramayana and Bible reading",
};

export const CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AUD",
  "CAD",
  "SGD",
  "AED",
  "JPY",
  "CNY",
  "NZD",
  "ZAR",
  "CHF",
  "SEK",
  "BRL",
  "MXN",
] as const;
