"use client";

// Team board: the QCS members and, under each person, their todo list —
// the "who is in charge of what" view. Tasks are opt-in and low-stakes
// (see CONTEXT.md): title + assignee is the minimum, due date optional.

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dayKey } from "@/lib/calendar";
import type { Member, Task } from "@/lib/types";

export default function TeamBoard() {
  const [supabase] = useState(() => createClient());
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [name, setName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [membersResult, tasksResult] = await Promise.all([
      supabase.from("members").select("*").order("full_name"),
      supabase
        .from("tasks")
        .select("*")
        .order("status")
        .order("due_date", { nullsFirst: false })
        .order("created_at"),
    ]);
    const firstError = membersResult.error ?? tasksResult.error;
    if (firstError) {
      setError(firstError.message);
      return;
    }
    setError(null);
    setMembers(membersResult.data ?? []);
    setTasks(tasksResult.data ?? []);
  }, [supabase]);

  useEffect(() => {
    // load is async: its setState calls run after the fetch resolves, not
    // synchronously in the effect body (the case this rule guards).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("members").insert({
      full_name: name.trim(),
      role_title: roleTitle.trim() || null,
    });
    if (error) {
      setError(error.message);
    } else {
      setName("");
      setRoleTitle("");
      load();
    }
  }

  async function removeMember(member: Member) {
    const openCount = tasks.filter(
      (task) => task.member_id === member.id && task.status === "open",
    ).length;
    if (
      openCount &&
      !window.confirm(
        `${member.full_name} still has ${openCount} open task(s); ` +
          "deleting the member deletes them too. Continue?",
      )
    ) {
      return;
    }
    const { error } = await supabase
      .from("members")
      .delete()
      .eq("id", member.id);
    if (error) {
      setError(error.message);
    } else {
      load();
    }
  }

  return (
    <section className="space-y-4">
      <form onSubmit={addMember} className="flex flex-wrap items-end gap-2">
        <input
          required
          placeholder="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          placeholder="Role (e.g. Events Director)"
          value={roleTitle}
          onChange={(e) => setRoleTitle(e.target.value)}
          className="w-56 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Add person
        </button>
      </form>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {members.length === 0 ? (
        <p className="text-sm text-black/50 dark:text-white/50">
          No team members yet — add the first one above.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {members.map((member) => (
            <MemberCard
              key={member.id}
              member={member}
              tasks={tasks.filter((task) => task.member_id === member.id)}
              onChanged={load}
              onDelete={() => removeMember(member)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function MemberCard({
  member,
  tasks,
  onChanged,
  onDelete,
}: {
  member: Member;
  tasks: Task[];
  onChanged: () => void;
  onDelete: () => void;
}) {
  const [supabase] = useState(() => createClient());
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const openCount = tasks.filter((task) => task.status === "open").length;
  const todayIso = dayKey(new Date());

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("tasks").insert({
      member_id: member.id,
      title: title.trim(),
      due_date: dueDate || null,
    });
    if (error) {
      setError(error.message);
    } else {
      setTitle("");
      setDueDate("");
      onChanged();
    }
  }

  async function toggleTask(task: Task) {
    const { error } = await supabase
      .from("tasks")
      .update({ status: task.status === "open" ? "done" : "open" })
      .eq("id", task.id);
    if (error) {
      setError(error.message);
    } else {
      onChanged();
    }
  }

  async function removeTask(task: Task) {
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      setError(error.message);
    } else {
      onChanged();
    }
  }

  return (
    <div className="rounded-xl border border-black/10 p-4 dark:border-white/15">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{member.full_name}</h3>
          {member.role_title && (
            <p className="text-xs text-black/50 dark:text-white/50">
              {member.role_title}
            </p>
          )}
          {member.notes && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              {member.notes}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs text-black/60 dark:bg-white/10 dark:text-white/60">
            {openCount} open
          </span>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${member.full_name}`}
            className="text-xs text-black/40 hover:text-red-500 dark:text-white/40"
          >
            ✕
          </button>
        </div>
      </div>

      <ul className="mt-3 space-y-1.5">
        {tasks.map((task) => {
          const overdue =
            task.status === "open" &&
            task.due_date !== null &&
            task.due_date < todayIso;
          return (
            <li key={task.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={task.status === "done"}
                onChange={() => toggleTask(task)}
                aria-label={`Mark ${task.title} ${
                  task.status === "open" ? "done" : "open"
                }`}
                className="h-4 w-4"
              />
              <span
                className={`flex-1 ${
                  task.status === "done"
                    ? "text-black/40 line-through dark:text-white/40"
                    : ""
                }`}
              >
                {task.title}
              </span>
              {task.due_date && (
                <span
                  className={`text-xs ${
                    overdue
                      ? "font-medium text-red-500"
                      : "text-black/50 dark:text-white/50"
                  }`}
                >
                  {task.due_date}
                </span>
              )}
              <button
                type="button"
                onClick={() => removeTask(task)}
                aria-label={`Delete ${task.title}`}
                className="text-xs text-black/40 hover:text-red-500 dark:text-white/40"
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>

      <form onSubmit={addTask} className="mt-3 flex gap-2">
        <input
          required
          placeholder="Add a task…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date"
          className="rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Add
        </button>
      </form>

      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
    </div>
  );
}
