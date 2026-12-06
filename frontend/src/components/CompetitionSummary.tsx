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
        title={competitionStatusLabel(competition.active)}
      >
        <span className="competition-status-label">
          {competitionStatusLabel(competition.active)}
        </span>
      </Tag>
      <CompetitionDate date={date} />
    </span>
    <span className="is-flex-grow-1">
      <span className="is-block has-text-weight-medium">{competition.name}</span>
      <span className="is-flex is-align-items-center has-text-grey is-size-7">
        <span>Club: {startCase(siteName ?? "") || "—"}</span>
        <span className="ml-auto">{date.toLocaleDateString("en-gb")}</span>
      </span>
    </span>
  </>
);
