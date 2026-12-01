import { newValidDate } from "ts-date";

import {
  type Competition,
  type CompetitionFromApi,
  CompetitionStatus,
  isCompetitionStatus,
} from "../types/leaderboard";

export const parseDate = (date: string) => {
  return newValidDate(date.replace(/(st|nd|rd|th)/, ""));
};

export const parseCompetitionDate = (
  item: CompetitionFromApi,
): Competition => ({
  ...item,
  active: isCompetitionStatus(item.active)
    ? item.active
    : CompetitionStatus.Scheduled,
  dateddmmyyyy: parseDate(item.dateddmmyyyy) || newValidDate(),
});

export const mapCompetitionNode = (node: {
  readonly competitionId?: string | null;
  readonly active?: string | null;
  readonly name?: string | null;
  readonly dateddmmyyyy?: string | null;
  readonly provisional?: string | null;
  readonly finalised?: string | null;
}): Competition => ({
  id: node.competitionId || "",
  active: isCompetitionStatus(node.active)
    ? node.active
    : CompetitionStatus.Scheduled,
  name: node.name || "",
  dateddmmyyyy: parseDate(node.dateddmmyyyy || "") || newValidDate(),
  provisional: node.provisional || "",
  finalised: node.finalised || "",
});
