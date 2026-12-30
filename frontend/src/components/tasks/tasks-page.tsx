"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, ListTodo, PartyPopper, Plus } from "lucide-react";
import { useState } from "react";

import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/common/states";
import { TaskForm } from "@/components/tasks/task-form";
import { TaskItem } from "@/components/tasks/task-item";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, unwrap } from "@/lib/api/client";
import type { Task } from "@/lib/hooks/tasks";
import { qk } from "@/lib/query-keys";

type View = "today" | "upcoming" | "overdue" | "completed";

const VIEWS: { value: View; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Completed" },
];

const EMPTY: Record<View, { icon: typeof ListTodo; title: string; text: string }> = {
  today: { icon: PartyPopper, title: "Nothing due today", text: "Add a task, or enjoy the space." },
  upcoming: { icon: CalendarClock, title: "Nothing coming up", text: "Tasks with a later date, or no date, show here." },
  overdue: { icon: CheckCircle2, title: "All caught up", text: "Nothing is overdue." },
  completed: { icon: ListTodo, title: "Nothing completed yet", text: "Finished tasks will appear here." },
};

function TaskList({ view, onEdit }: { view: View; onEdit: (t: Task) => void }) {
  const q = useQuery({
    queryKey: qk.tasks(view),
    queryFn: () => unwrap(api.GET("/api/tasks", { params: { query: { view, limit: 200 } } })),
  });
  if (q.isPending) return <ListSkeleton rows={4} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.data.length === 0) {
    const e = EMPTY[view];
    return <EmptyState icon={e.icon} title={e.title} text={e.text} />;
  }
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {q.data.map((t) => (
        <TaskItem key={t.id} task={t} onEdit={onEdit} />
      ))}
    </ul>
  );
}

export function TasksPage() {
  const [view, setView] = useState<View>("today");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  return (
    <>
      <PageHeader
        title="Tasks"
        description="To-dos, steps and repeats."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus /> New task
          </Button>
        }
      />
      <Tabs value={view} onValueChange={(v) => setView(v as View)}>
        <TabsList className="mb-4 grid h-11 w-full grid-cols-4 sm:inline-flex sm:w-auto">
          {VIEWS.map((v) => (
            <TabsTrigger key={v.value} value={v.value} className="sm:px-4">
              {v.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {VIEWS.map((v) => (
          <TabsContent key={v.value} value={v.value}>
            <TaskList view={v.value} onEdit={setEditing} />
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
            <DialogDescription>Only the name is needed.</DialogDescription>
          </DialogHeader>
          <TaskForm
            autoFocus
            defaultDue={view === "upcoming" ? "none" : "today"}
            onDone={() => setAdding(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
            <DialogDescription>Changes are saved when you press Save.</DialogDescription>
          </DialogHeader>
          {editing && <TaskForm key={editing.id} task={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
