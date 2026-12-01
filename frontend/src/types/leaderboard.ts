import { ValidDate } from "ts-date";

type Override<T, U> = Omit<T, keyof U> & U;

export const CompetitionStatus = {
  Live: "0",
  Scheduled: "1",
  Finalised: "2",
  Provisional: "3",
} as const;

export type CompetitionStatus =
  (typeof CompetitionStatus)[keyof typeof CompetitionStatus];

const competitionStatusValues: readonly string[] =
  Object.values(CompetitionStatus);

export const isCompetitionStatus = (
  value: unknown,
): value is CompetitionStatus =>
  typeof value === "string" && competitionStatusValues.includes(value);

export type CompetitionFromApi = {
  readonly id: string;
  readonly active: CompetitionStatus;
  readonly name: string;
  readonly dateddmmyyyy: string;
  readonly provisional: string | null;
  readonly finalised: string | null;
};

export type Competition = Override<
  CompetitionFromApi,
  { readonly dateddmmyyyy: ValidDate }
>;

export type LeaderboardSummary = {
  readonly id: string | number;
  readonly name: string;
};

export type LeaderboardColumn = {
  readonly name: string;
  readonly label: string;
};

export type LeaderboardItem = LeaderboardItemFromApi & {
  readonly _index: number;
};

export type LeaderboardCell = string | number | boolean | null | undefined;

export type LeaderboardItemFromApi = {
  readonly classname: string;
} & Readonly<Record<string, LeaderboardCell>>;

export type LeaderboardPayload = Override<
  LeaderboardPayloadFromApi,
  {
    readonly items: readonly LeaderboardItem[];
  }
>;

export type LeaderboardPayloadFromApi = {
  readonly columns: readonly LeaderboardColumn[];
  readonly items: readonly LeaderboardItemFromApi[];
};

export type FilterState = {
  readonly query: string;
  readonly driver: string;
  readonly className: string;
};
