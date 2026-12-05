import * as React from "react";
import { startCase } from "@s-libs/micro-dash";
import { Tag } from "react-bulma-components";

import {
  competitionStatusColor,
  competitionStatusLabel,
} from "../lib/competitionStatus";
import { CompetitionDate } from "./CompetitionDate";
import "./CompetitionSummary.css";
import type { Competition } from "../types/leaderboard";

export const CompetitionSummary = ({
  competition,
  siteName,
  date,
}: {
  readonly competition: Competition;
  readonly siteName: string | undefined;
  readonly date: Competition["dateddmmyyyy"];
}) => (
  <>
    <span className="is-flex is-align-items-center mr-3">
      <Tag
        color={competitionStatusColor(competition.active)}
        className="competition-status-tag is-flex-shrink-0 is-justify-content-center"
      >
        {competitionStatusLabel(competition.active)}
      </Tag>
      <CompetitionDate date={date} />
    </span>
    <span className="has-text-weight-medium">
      {competition.name}
      <span className="is-block has-text-grey is-size-7">
        Club: {startCase(siteName ?? "") || "—"}
      </span>
    </span>
  </>
);
