import * as React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { Footer } from "./Footer";

describe("Footer", () => {
  test("renders without crashing", () => {
    render(<Footer />);
    expect(screen.getByText("Timing App Lite")).toBeInTheDocument();
  });
});
