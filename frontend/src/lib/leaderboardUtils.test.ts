import type {
  LeaderboardItem,
  LeaderboardPayloadFromApi,
} from "../types/leaderboard";
import {
  extractNotesText,
  filterLeaderboardRows,
  getLeaderboardClassOptions,
  isSectionRow,
  isSelectableLeaderboard,
  mergeRowsByEntry,
  rowSearchText,
  stringifyCell,
} from "./leaderboardUtils";

describe("leaderboard filtering", () => {
  const rows: readonly LeaderboardItem[] = [
    { _index: 0, entry: "1", driver: "Alice Smith", classname: "Class B" },
    { _index: 1, entry: "2", driver: "Bob", classname: "Class A" },
    { _index: 2, entry: "3", driver: "Alice Jones", classname: "Autosolo" },
    { _index: 3, classname: "Class A" },
    { _index: 4, entry: "4", driver: "Dana", classname: "-" },
    { _index: 5, entry: "5", driver: "Eve", classname: "" },
  ];

  test("combines case-insensitive filters while retaining special classes", () => {
    expect(
      filterLeaderboardRows(rows, {
        query: " ALICE ",
        driver: "alice",
        className: "class b",
      }),
    ).toEqual([rows[0], rows[2]]);
  });

  test("uses all fields for global search and preserves unfiltered rows", () => {
    expect(
      filterLeaderboardRows(rows, {
        query: "class a",
        driver: "",
        className: "",
      }),
    ).toEqual([rows[1], rows[3]]);
    expect(
      filterLeaderboardRows(rows, { query: "", driver: "", className: "" }),
    ).toEqual(rows);
  });

  test("lists distinct sorted classes for entries, excluding blank and dash", () => {
    expect(getLeaderboardClassOptions(rows)).toEqual([
      "Autosolo",
      "Class A",
      "Class B",
    ]);
  });
});

describe("mergeRowsByEntry", () => {
  test("updates existing rows with matching entry", () => {
    const existing: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
    ];

    const incoming: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
    ];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
    ]);
  });

  test("appends new rows that don't exist in existing", () => {
    const existing: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ];

    const incoming: readonly LeaderboardItem[] = [
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
      {
        _index: 2,
        entry: "3",
        driver: "Charlie",
        time: "2:00",
        classname: "Class A",
      },
    ];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
      {
        _index: 2,
        entry: "3",
        driver: "Charlie",
        time: "2:00",
        classname: "Class A",
      },
    ]);
  });

  test("preserves rows without entry key (section rows)", () => {
    const existing: readonly LeaderboardItem[] = [
      { _index: 0, classname: "Class A" },
      {
        _index: 1,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ];

    const incoming: readonly LeaderboardItem[] = [
      {
        _index: 1,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
    ];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      { _index: 0, classname: "Class A" },
      {
        _index: 1,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
    ]);
  });

  test("handles empty existing array", () => {
    const existing: readonly LeaderboardItem[] = [];

    const incoming: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ]);
  });

  test("handles empty incoming array", () => {
    const existing: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ];

    const incoming: readonly LeaderboardItem[] = [];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
    ]);
  });

  test("sorts result by _index property", () => {
    const existing: readonly LeaderboardItem[] = [
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:30",
        classname: "Class A",
      },
      {
        _index: 2,
        entry: "3",
        driver: "Charlie",
        time: "2:00",
        classname: "Class A",
      },
    ];

    const incoming: readonly LeaderboardItem[] = [
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
    ];

    const result = mergeRowsByEntry(existing, incoming);

    expect(result).toEqual([
      {
        _index: 0,
        entry: "1",
        driver: "Alice",
        time: "1:25",
        classname: "Class A",
      },
      {
        _index: 1,
        entry: "2",
        driver: "Bob",
        time: "1:45",
        classname: "Class A",
      },
      {
        _index: 2,
        entry: "3",
        driver: "Charlie",
        time: "2:00",
        classname: "Class A",
      },
    ]);
  });
});

describe("extractNotesText", () => {
  const makePayload = (
    columns: readonly { name: string; label: string }[],
    items: readonly Record<string, string | number | undefined>[],
  ): LeaderboardPayloadFromApi => ({
    columns,
    items: items.map((item) => ({
      classname: "",
      ...item,
    })),
  });

  test("returns text from first column of first item", () => {
    const payload = makePayload(
      [{ name: "notes", label: "Notes" }],
      [{ notes: "Hello world" }],
    );

    expect(extractNotesText(payload)).toBe("Hello world");
  });

  test("returns empty string when items array is empty", () => {
    const payload = makePayload([{ name: "notes", label: "Notes" }], []);

    expect(extractNotesText(payload)).toBe("");
  });

  test("returns empty string when columns array is empty", () => {
    const payload = makePayload([], [{ notes: "Hello" }]);

    expect(extractNotesText(payload)).toBe("");
  });

  test("returns empty string when both columns and items are empty", () => {
    const payload = makePayload([], []);

    expect(extractNotesText(payload)).toBe("");
  });

  test("returns cell value when present", () => {
    const payload = makePayload(
      [{ name: "notes", label: "Notes" }],
      [{ notes: "MattWozEre2026" }],
    );

    expect(extractNotesText(payload)).toBe("MattWozEre2026");
  });

  test("handles undefined cell value as empty string", () => {
    const payload = makePayload(
      [{ name: "notes", label: "Notes" }],
      [{ other: "value" }],
    );

    expect(extractNotesText(payload)).toBe("");
  });

  test("coerces numeric cell value to string", () => {
    const payload = makePayload(
      [{ name: "notes", label: "Notes" }],
      [{ notes: 42 }],
    );

    expect(extractNotesText(payload)).toBe("42");
  });

  test("preserves newlines in text", () => {
    const payload = makePayload(
      [{ name: "description", label: "Description" }],
      [{ description: "Line 1\nLine 2\nLine 3" }],
    );

    expect(extractNotesText(payload)).toBe("Line 1\nLine 2\nLine 3");
  });
});

describe("stringifyCell", () => {
  test("returns empty string for null", () => {
    expect(stringifyCell(null)).toBe("");
  });

  test("returns empty string for undefined", () => {
    expect(stringifyCell(undefined)).toBe("");
  });

  test("returns 0 as string for zero", () => {
    expect(stringifyCell(0)).toBe("0");
  });

  test("trims whitespace from strings", () => {
    expect(stringifyCell("  hello  ")).toBe("hello");
  });

  test("converts number to string", () => {
    expect(stringifyCell(42)).toBe("42");
  });

  test("converts boolean to string", () => {
    expect(stringifyCell(false)).toBe("false");
  });

  test("returns trimmed string as-is", () => {
    expect(stringifyCell("abc")).toBe("abc");
  });
});

describe("rowSearchText", () => {
  test("joins all values as lowercase", () => {
    const item = {
      _index: 0,
      classname: "Class A",
      entry: "1",
      driver: "Alice",
      time: "1:30",
    } as LeaderboardItem;

    expect(rowSearchText(item)).toBe("0 class a 1 alice 1:30");
  });

  test("skips empty values", () => {
    const item = {
      _index: 0,
      classname: "Class A",
      entry: "1",
      driver: "",
    } as LeaderboardItem;

    expect(rowSearchText(item)).toBe("0 class a 1 ");
  });
});

describe("isSectionRow", () => {
  test("returns true when classname is empty", () => {
    const item = {
      _index: 0,
      classname: "",
    } as LeaderboardItem;

    expect(isSectionRow(item)).toBe(true);
  });

  test("returns true when item has only 2 keys", () => {
    const item = { _index: 0, classname: "A" } as LeaderboardItem;

    expect(isSectionRow(item)).toBe(true);
  });

  test("returns false for normal row", () => {
    const item = {
      _index: 0,
      classname: "Class A",
      entry: "1",
      driver: "Alice",
    } as LeaderboardItem;

    expect(isSectionRow(item)).toBe(false);
  });
});

describe("isSelectableLeaderboard", () => {
  test("returns false for Event Notes", () => {
    expect(isSelectableLeaderboard({ id: 1, name: "Event Notes" })).toBe(false);
  });

  test("returns false for Event List", () => {
    expect(isSelectableLeaderboard({ id: 2, name: "Event List" })).toBe(false);
  });

  test("trims whitespace before comparing", () => {
    expect(isSelectableLeaderboard({ id: 3, name: "  Event Notes  " })).toBe(
      false,
    );
  });

  test("returns true for normal leaderboard", () => {
    expect(isSelectableLeaderboard({ id: 4, name: "Sprint Race" })).toBe(true);
  });
});
