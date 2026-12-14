import { renderHook, act } from "@testing-library/react";

import type { LeaderboardItem } from "../types/leaderboard";
import { useEntrantNotifications } from "./useEntrantNotifications";

const mockShowNotification = jest.fn().mockResolvedValue(undefined);
const mockRequestPermission = jest.fn();

// eslint-disable-next-line functional/immutable-data -- test setup for browser API mocking
Object.defineProperty(globalThis, "Notification", {
  value: jest.fn(),
  writable: true,
  configurable: true,
});

// eslint-disable-next-line functional/immutable-data -- test setup for browser API mocking
Object.defineProperty(Notification, "permission", {
  get: () => "granted",
  configurable: true,
});

// eslint-disable-next-line functional/immutable-data -- test setup for browser API mocking
Object.defineProperty(Notification, "requestPermission", {
  value: mockRequestPermission,
  writable: true,
  configurable: true,
});

// eslint-disable-next-line functional/immutable-data -- test setup for browser API mocking
Object.defineProperty(navigator, "serviceWorker", {
  value: {
    ready: Promise.resolve({
      showNotification: mockShowNotification,
    }),
  },
  writable: true,
  configurable: true,
});

beforeEach(() => {
  mockShowNotification.mockClear();
  mockRequestPermission.mockClear();
  mockRequestPermission.mockResolvedValue("granted");
});

const setPermission = (value: string) =>
  // eslint-disable-next-line functional/immutable-data -- test helper for browser API mocking
  Object.defineProperty(Notification, "permission", {
    value,
    configurable: true,
  });

describe("useEntrantNotifications", () => {
  const makeRow = (
    entry: string,
    driver: string,
    pos?: string,
  ): LeaderboardItem => ({
    _index: 0,
    entry,
    driver,
    ...(pos !== undefined ? { pos } : {}),
    classname: "Class A",
    time: "1:30",
    test1: "48.2",
  });

  describe("notifyIfFavourite", () => {
    test("sends notification for favourited entrant", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [makeRow("5", "Alice", "1")];
      const isFavourite = (entry: string) => entry === "5";

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockShowNotification).toHaveBeenCalledWith(
        "5 - Alice (P1)",
        expect.objectContaining({ body: "Test 1 result in Test Comp — 48.2" }),
      );
    });

    test("does not send notification for non-favourited entrant", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [makeRow("5", "Alice", "1")];
      const isFavourite = (entry: string) => entry === "99";

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).not.toHaveBeenCalled();
    });

    test("sends notification for each favourited entrant in batch", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [
        makeRow("1", "Alice", "1"),
        makeRow("2", "Bob", "2"),
        makeRow("3", "Charlie", "3"),
      ];
      const isFavourite = (entry: string) => entry === "1" || entry === "3";

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledTimes(2);
      expect(mockShowNotification).toHaveBeenCalledWith(
        "1 - Alice (P1)",
        expect.anything(),
      );
      expect(mockShowNotification).toHaveBeenCalledWith(
        "3 - Charlie (P3)",
        expect.anything(),
      );
    });

    test("skips rows with undefined entry", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [
        {
          _index: 0,
          classname: "Section",
          driver: undefined,
          entry: undefined,
        } as unknown as LeaderboardItem,
        makeRow("1", "Alice", "1"),
      ];
      const isFavourite = () => true;

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockShowNotification).toHaveBeenCalledWith(
        "1 - Alice (P1)",
        expect.anything(),
      );
    });

    test("handles missing pos field gracefully", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [makeRow("1", "Alice")];
      const isFavourite = () => true;

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledWith(
        "1 - Alice",
        expect.objectContaining({ body: "Test 1 result in Test Comp — 48.2" }),
      );
    });

    test("does not notify when permission is not granted", async () => {
      setPermission("denied");

      const { result } = renderHook(() => useEntrantNotifications());

      const rows = [makeRow("1", "Alice", "1")];
      const isFavourite = () => true;

      await act(async () => {
        result.current.notifyIfFavourite(rows, isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).not.toHaveBeenCalled();

      setPermission("granted");
    });

    test("empty rows produces no notification", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const isFavourite = () => true;

      await act(async () => {
        result.current.notifyIfFavourite([], isFavourite, "Test Comp", []);
        await Promise.resolve();
      });

      expect(mockShowNotification).not.toHaveBeenCalled();
    });

    test("reports the changed test even when a higher-numbered test already has a result", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const row: LeaderboardItem = {
        _index: 0,
        entry: "5",
        driver: "Alice",
        pos: "1",
        classname: "Class A",
        test1: "48.2 47.9 48.1  TOT=96",
        test2: "60.0 59.1 58.2  TOT=117.3",
        test3: "42.6 42.1 WT=70.7  TOT=84.7",
        test4: "57.0 55.9 55.8  TOT=111.7",
      };
      const rows: LeaderboardItem[] = [row];
      const previousRows: LeaderboardItem[] = [{ ...row, test2: "" }];
      const isFavourite = (entry: string) => entry === "5";

      await act(async () => {
        result.current.notifyIfFavourite(
          rows,
          isFavourite,
          "Test Comp",
          previousRows,
        );
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledWith(
        "5 - Alice (P1)",
        expect.objectContaining({
          body: "Test 2 result in Test Comp — 60.0 59.1 58.2  TOT=117.3",
        }),
      );
    });

    test("does not notify for missing, empty, or unchanged test values", async () => {
      const { result } = renderHook(() => useEntrantNotifications());

      const rows: LeaderboardItem[] = [
        { ...makeRow("1", "Alice"), test1: "" },
        { ...makeRow("2", "Bob"), test1: undefined },
        makeRow("3", "Charlie"),
        { _index: 0, classname: "Class A", entry: "4", driver: "Dana" },
      ];
      const previousRows = [makeRow("1", "Alice"), makeRow("3", "Charlie")];
      const isFavourite = () => true;

      await act(async () => {
        result.current.notifyIfFavourite(
          rows,
          isFavourite,
          "Test Comp",
          previousRows,
        );
        await Promise.resolve();
      });

      expect(mockShowNotification).not.toHaveBeenCalled();
    });

    test("includes every changed non-empty test in one notification", async () => {
      const { result } = renderHook(() => useEntrantNotifications());
      const previousRow: LeaderboardItem = {
        ...makeRow("1", "Alice"),
        test2: "",
        test3: "old",
      };
      const previousRows: LeaderboardItem[] = [previousRow];
      const rows = [{ ...previousRow, test1: "50", test2: "60", test3: "" }];

      await act(async () => {
        result.current.notifyIfFavourite(
          rows,
          () => true,
          "Test Comp",
          previousRows,
        );
        await Promise.resolve();
      });

      expect(mockShowNotification).toHaveBeenCalledTimes(1);
      expect(mockShowNotification).toHaveBeenCalledWith(
        "1 - Alice",
        expect.objectContaining({
          body: "Test 1 result in Test Comp — 50\nTest 2 result in Test Comp — 60",
        }),
      );
    });
  });

  describe("requestPermission", () => {
    test("calls Notification.requestPermission when permission is default", async () => {
      setPermission("default");

      const { result } = renderHook(() => useEntrantNotifications());

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(mockRequestPermission).toHaveBeenCalled();

      setPermission("granted");
    });

    test("does not call requestPermission when already granted", async () => {
      setPermission("granted");

      const { result } = renderHook(() => useEntrantNotifications());

      await act(async () => {
        await result.current.requestPermission();
      });

      expect(mockRequestPermission).not.toHaveBeenCalled();
    });
  });
});
