import { resolve } from "$app/paths";
import type { Expense, Payment } from "./db";
import { yearApart } from "./folded-months.svelte";

/** Dónde se ve en la lista algo de esa fecha: en el grupo o, si es de un año anterior, en la pantalla de ese año. */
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
