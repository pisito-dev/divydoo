import { resolve } from "$app/paths";
import type { Expense, Payment } from "../db";
import { yearApart } from "./folded-months.svelte";

/** Where something with that date shows in the list: in the group or, if it's from a past year, on that year's screen. */
export function listUrl(
  groupId: string,
  date: string,
  {
    expenses = [],
    payments = [],
  }: { expenses?: Expense[]; payments?: Payment[] } = {},
) {
  const year =
    date &&
    yearApart(
      date,
      [...expenses, ...payments].map((entry) => entry.date),
    );
  return year
    ? resolve("/groups/[id]/years/[year]", { id: groupId, year })
    : resolve("/groups/[id]/[[tab=tab]]", { id: groupId });
}
