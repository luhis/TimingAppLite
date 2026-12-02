import "bulma/css/bulma.min.css";
import "@creativebulma/bulma-tooltip/dist/bulma-tooltip.min.css";

import React from "react";
import type { GatsbyBrowser } from "gatsby";
import { initAppInsights, trackException } from "./src/lib/appInsights";
import { ErrorBoundary } from "./src/components/ErrorBoundary";
import { initializeInstallPrompt } from "./src/lib/installPrompt";

export const onClientEntry: NonNullable<GatsbyBrowser["onClientEntry"]> = () => {
  initializeInstallPrompt();
  initAppInsights();

  window.addEventListener("error", (event) => {
    const error: unknown = event.error;
    trackException(error instanceof Error ? error : new Error(event.message), {
      filename: event.filename,
      lineno: String(event.lineno),
      colno: String(event.colno),
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const error =
      event.reason instanceof Error
        ? event.reason
        : new Error(String(event.reason));
    trackException(error, { type: "unhandledrejection" });
  });

  if ("serviceWorker" in navigator) {
    const reportServiceWorkerError = (reason: unknown): void => {
      trackException(reason instanceof Error ? reason : new Error(String(reason)), {
        type: "serviceworker",
      });
    };

    navigator.serviceWorker.ready
      .then((registration) => {
        registration.update().catch(reportServiceWorkerError);

        setInterval(() => {
          registration.update().catch(reportServiceWorkerError);
        }, 24 * 60 * 60 * 1000);

        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => window.location.reload(),
          { once: true },
        );
      })
      .catch(reportServiceWorkerError);
  }
};

export const wrapRootElement: GatsbyBrowser["wrapRootElement"] = ({
  element,
}) => <ErrorBoundary>{element}</ErrorBoundary>;
