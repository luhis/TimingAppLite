import type { BrowserPluginArgs } from "gatsby";
import { onClientEntry } from "./gatsby-browser";
import { initAppInsights, trackException } from "./src/lib/appInsights";

jest.mock("./src/lib/appInsights", () => ({
  initAppInsights: jest.fn(),
  trackException: jest.fn(),
}));
jest.mock("./src/lib/installPrompt", () => ({
  initializeInstallPrompt: jest.fn(),
}));

test("reports service worker update failures", async () => {
  const error = new Error("Update failed");
  const originalServiceWorker = Object.getOwnPropertyDescriptor(
    navigator,
    "serviceWorker",
  );
  const addEventListener = jest.fn();
  jest.useFakeTimers();
  // eslint-disable-next-line functional/immutable-data -- test setup for browser API mocking
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      ready: Promise.resolve({
        update: jest.fn().mockRejectedValue(error),
      }),
      addEventListener,
    },
  });

  try {
    onClientEntry({} as BrowserPluginArgs, { plugins: [] });
    await Promise.resolve();
    await Promise.resolve();

    expect(initAppInsights).toHaveBeenCalled();
    expect(trackException).toHaveBeenCalledWith(error, { type: "serviceworker" });
    expect(addEventListener).toHaveBeenCalledWith(
      "controllerchange",
      expect.any(Function),
      { once: true },
    );
  } finally {
    jest.useRealTimers();
    if (originalServiceWorker) {
      // eslint-disable-next-line functional/immutable-data -- restore the browser API after the test
      Object.defineProperty(navigator, "serviceWorker", originalServiceWorker);
    } else {
      Reflect.deleteProperty(navigator, "serviceWorker");
    }
  }
});
