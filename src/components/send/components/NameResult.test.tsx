jest.mock("../../../electronBridge");

import React from "react";
import { screen } from "@testing-library/react";
import { render } from "../../../test-utils";
import NameResult from "./NameResult";

describe("NameResult lookalike warning", () => {
  const addr = "utest1" + "q".repeat(85);

  it("warns when a resolved name visually mimics a registered name from the snapshot", () => {
    render(
      <NameResult
        lookup={{
          kind: "found",
          name: "a1matymeetup.zcash",
          address: addr,
          lookalikes: [{ name: "almatymeetup", reason: "confusable" }],
        }}
        onPick={jest.fn()}
      />,
    );
    expect(
      screen.getByText("Looks very similar to almatymeetup.zcash. Check the full address before sending."),
    ).toBeInTheDocument();
  });

  it("warns with contact phrasing when a resolved name closely resembles a saved ZNS contact", () => {
    render(
      <NameResult
        lookup={{
          kind: "found",
          name: "rnaria.zec",
          address: addr,
        }}
        contactAliases={["maria.zcash"]}
        onPick={jest.fn()}
      />,
    );
    expect(
      screen.getByText("Looks very similar to your contact maria.zcash. Check the full address before sending."),
    ).toBeInTheDocument();
  });

  it("renders no warning for unrelated names", () => {
    render(
      <NameResult
        lookup={{
          kind: "found",
          name: "zingosky73518.zcash",
          address: addr,
        }}
        contactAliases={["zingopine73518.zcash"]}
        onPick={jest.fn()}
      />,
    );
    expect(screen.queryByText(/Looks very similar/)).not.toBeInTheDocument();
  });
});
