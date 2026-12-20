import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { render } from "../../test-utils";
import { ipcRenderer, native } from "../../electronBridge";
import { ServerChainNameEnum, UnifiedAddressClass, WalletType, ToAddrClass } from "../appstate";
import ZnsScreen from "./ZnsScreen";
import ToAddrBox from "../send/components/ToAddrBox";
import { _clearZnsCacheForTests } from "../../utils/zns";

jest.mock("../../electronBridge");

const ua = "utest1" + "q".repeat(85);
const testWallet = { chain_name: ServerChainNameEnum.testChainName, id: 4 } as WalletType;
const invoke = ipcRenderer.invoke as jest.Mock;
const wallet = {
  currentWallet: testWallet,
  addressesUnified: [new UnifiedAddressClass(0, 0, ua, true, false, false)],
};

beforeEach(() => {
  invoke.mockReset();
  _clearZnsCacheForTests();
});

it("passes typed payment names to the testnet resolver and picks only on user selection", async () => {
  const updateToField = jest.fn();
  const updateZnsAlias = jest.fn();
  (native.parse_address as jest.Mock).mockResolvedValue('{"status":"invalid"}');
  invoke.mockResolvedValue({ ok: true, address: ua });
  render(
    <ToAddrBox
      toaddr={new ToAddrClass()}
      fiat={{ currency: "USD", price: 0 }}
      fromAmount={2}
      maxAmount={2}
      updateToField={updateToField}
      updateZnsAlias={updateZnsAlias}
      setMaxAmount={jest.fn()}
      onStatusChange={jest.fn()}
      block={4761000}
      serverChainName={testWallet.chain_name}
      currencyName="TAZ"
      addAddressBookEntry={jest.fn()}
    />,
    { contextOverrides: wallet },
  );
  fireEvent.change(screen.getByRole("textbox", { name: /recipient address/i }), { target: { value: "Alice.zcash" } });
  const result = await screen.findByRole("button", { name: /Pay alice.zcash/ }, { timeout: 3000 });
  expect(invoke).toHaveBeenCalledWith("zns:resolve", "alice", "test");
  expect(invoke).not.toHaveBeenCalledWith("zns:profile", expect.anything());
  expect(updateToField).not.toHaveBeenCalledWith(ua, null, null);
  fireEvent.click(result);
  expect(updateToField).toHaveBeenCalledWith(ua, null, null);
  expect(updateZnsAlias).toHaveBeenCalledWith("alice.zcash");
});

it("keeps all three screens off other chains", () => {
  for (const page of ["profile", "my-name", "petitions"] as const) {
    const view = render(<ZnsScreen page={page} />, {
      contextOverrides: { currentWallet: { ...testWallet, chain_name: ServerChainNameEnum.mainChainName } },
    });
    expect(screen.queryByText(/ZNS · Testnet/)).not.toBeInTheDocument();
    view.unmount();
  }
  expect(invoke).not.toHaveBeenCalled();
});

it("uses the verified profile to prefill the recipient and preserves its alias", async () => {
  const setSendTo = jest.fn();
  invoke.mockResolvedValue({
    ok: true,
    value: { name: "alice", address: ua, verified: true, socials: [{ url: "https://example.org/a", verified: false }] },
  });
  render(<ZnsScreen page="profile" />, { contextOverrides: { ...wallet, setSendTo } });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Look up profile"));
  expect(await screen.findByText("Address verified by Zcash.me")).toBeInTheDocument();
  expect(screen.getByText("Unverified link")).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledWith("zns:profile", "alice");
  fireEvent.click(screen.getByText("Use in Send"));
  expect(setSendTo).toHaveBeenCalledWith({ address: ua, znsAlias: "alice.zcash" });
});

it.each(["missing", "mismatch"])("shows an explicit warning for a %s profile", async (status) => {
  invoke.mockResolvedValue({ ok: true, status, value: { name: "alice", address: ua, verified: false, socials: [] } });
  render(<ZnsScreen page="profile" />, { contextOverrides: wallet });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Look up profile"));
  const warning = await screen.findByRole("alert");
  expect(warning).toHaveTextContent(status === "missing" ? "No Zcash.me profile found" : "different name or address");
  expect(screen.getByText(ua)).toBeVisible();
  expect(screen.queryByText("Address verified by Zcash.me")).not.toBeInTheDocument();
});

it("offers a wallet rename only after a confirmed binding, then checks it a second time", async () => {
  const owned = { name: "alice", address: ua, txid: "a".repeat(64), height: 4745678 };
  const renameWallet = jest.fn().mockResolvedValue(undefined);
  invoke.mockResolvedValueOnce({ ok: true, value: false }).mockResolvedValue({ ok: true, value: owned });
  render(<ZnsScreen page="my-name" renameWallet={renameWallet} />, { contextOverrides: wallet });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Check availability"));
  expect(await screen.findByText("Registered to this wallet")).toBeInTheDocument();
  expect(screen.getByText(owned.txid)).toBeInTheDocument();
  expect(renameWallet).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Use as wallet name"));
  expect(await screen.findByText("This is your wallet name")).toBeInTheDocument();
  expect(renameWallet).toHaveBeenCalledWith(4, "alice.zcash");
  expect(invoke.mock.calls.filter(([channel]) => channel === "zns:owned")).toHaveLength(2);
});

it("a changed query discards an older response", async () => {
  let end: (v: unknown) => void = () => {};
  invoke.mockReturnValue(
    new Promise((done) => {
      end = done;
    }),
  );
  render(<ZnsScreen page="profile" />, { contextOverrides: wallet });
  const field = screen.getByLabelText("Zcash name");
  fireEvent.change(field, { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Look up profile"));
  fireEvent.change(field, { target: { value: "bob" } });
  end({ ok: true, value: { name: "alice", address: ua, verified: true, socials: [] } });
  await waitFor(() => expect(screen.queryByText("Use in Send")).not.toBeInTheDocument());
});

it("previews the canonical name locally and never presents the preview as registration", () => {
  render(<ZnsScreen page="my-name" />, { contextOverrides: wallet });
  const field = screen.getByLabelText("Zcash name");
  fireEvent.change(field, { target: { value: "Juniper.ZEC" } });
  expect(screen.getByText("Preview")).toBeVisible();
  expect(screen.getByText("juniper.zcash")).toBeVisible();
  expect(screen.queryByText("Registered to this wallet")).not.toBeInTheDocument();
  fireEvent.change(field, { target: { value: "" } });
  expect(screen.queryByText("juniper.zcash")).not.toBeInTheDocument();
  expect(invoke).not.toHaveBeenCalled();
});

it("a claim needs a positive testnet quote and is only staged for review", async () => {
  const setSendTo = jest.fn();
  const memo = "ZNS:claim:1y:alice:" + ua;
  invoke
    .mockResolvedValueOnce({ ok: true, value: true })
    .mockResolvedValueOnce({ ok: true, value: { name: "alice", address: "utest1mint", memo } });
  render(<ZnsScreen page="my-name" />, { contextOverrides: { ...wallet, setSendTo } });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Check availability"));
  const prepare = await screen.findByText("Review registration");
  expect(prepare).toBeDisabled();
  fireEvent.change(screen.getByLabelText("One-year quote in TAZ"), { target: { value: "0,01234567" } });
  fireEvent.click(prepare);
  await waitFor(() =>
    expect(setSendTo).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 0.01234567,
        address: "utest1mint",
        memoString: memo,
      }),
    ),
  );
  expect(invoke).toHaveBeenCalledWith("zns:register", "alice", ua);
  expect(native.send).not.toHaveBeenCalled();
});

it("creates a local petition, signs by name and opens a checked receipt", async () => {
  const id = "018ea210-ec93-4ea2-889a-bc69774f1035";
  const item = { id, name: "alice", createdAt: Date.now(), text: "Add testnet docs", count: 0 };
  const entry = { name: "alice", address: ua, signedAt: Date.now(), signature: "receipt", valid: true };
  invoke
    .mockResolvedValueOnce({ ok: true, value: null })
    .mockResolvedValueOnce({ ok: true, value: [] })
    .mockResolvedValueOnce({ ok: true, value: item })
    .mockResolvedValueOnce({ ok: true, value: entry })
    .mockResolvedValueOnce({ ok: true, value: [entry] });
  render(<ZnsScreen page="petitions" />, { contextOverrides: wallet });
  await screen.findByText(/No petitions on this device yet/);
  fireEvent.change(screen.getByLabelText("Your registered name"), { target: { value: "alice.zec" } });
  fireEvent.change(screen.getByRole("textbox", { name: /Petition text/ }), { target: { value: item.text } });
  fireEvent.click(screen.getByText("Create petition"));
  expect(await screen.findByText("No signatures yet.")).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledWith("zns:create", "alice.zec", item.text);
  fireEvent.click(screen.getByText("Sign with my name"));
  expect(await screen.findByText("Local signature valid")).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledWith("zns:sign", id, "alice.zec");
  expect(invoke).toHaveBeenCalledWith("zns:signatures", id);
  expect(screen.getByText("View signatures (1)")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Address and signature"));
  expect(screen.getByText("receipt")).toBeVisible();
  expect(native.send).not.toHaveBeenCalled();
});

it("keeps shared signing blocked until a confirmed memo verifies the active name", async () => {
  const record = {
    id: "3d3214e8-b6d2-457c-9d4d-17ad7606d898",
    name: "bob",
    text: "Improve documentation",
    count: 1,
    createdAt: Date.now(),
  };
  const pending = { name: "alice", state: "pending", expiresAt: Date.now() + 1800000 };
  invoke
    .mockResolvedValueOnce({ ok: true, value: "http://127.0.0.1:47838" })
    .mockResolvedValueOnce({ ok: true, value: [record] })
    .mockResolvedValueOnce({ ok: true, value: pending })
    .mockResolvedValueOnce({ ok: true, value: { ...pending, state: "verified" } })
    .mockResolvedValueOnce({ ok: false, reason: "already-signed" });
  render(<ZnsScreen page="petitions" />, { contextOverrides: wallet });
  await screen.findByText(record.text);
  fireEvent.change(screen.getByLabelText("Your registered name"), { target: { value: "alice" } });
  const sign = screen.getByText("Sign with my name");
  expect(sign).toBeDisabled();
  fireEvent.click(screen.getByText("Verify ownership"));
  expect(await screen.findByText(/Waiting for a confirmed memo/)).toBeInTheDocument();
  expect(sign).toBeDisabled();
  fireEvent.click(screen.getByText("Check for memo"));
  expect(await screen.findByText("Name verified")).toBeInTheDocument();
  expect(sign).toBeEnabled();
  fireEvent.click(sign);
  expect(await screen.findByText(/already signed/)).toBeInTheDocument();
  expect(invoke).toHaveBeenCalledWith("zns:proof", "alice", true);
  expect(screen.getByText("View signatures (1)")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Your registered name"), { target: { value: "someoneelse" } });
  expect(sign).toBeDisabled();
});

it("rejects watch-only registration and signatures", async () => {
  invoke
    .mockResolvedValueOnce({ ok: true, value: true })
    .mockResolvedValueOnce({ ok: true, value: null })
    .mockResolvedValueOnce({ ok: true, value: [] });
  const contextOverrides = { ...wallet, readOnly: true };
  const view = render(<ZnsScreen page="my-name" />, { contextOverrides });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "alice" } });
  fireEvent.click(screen.getByText("Check availability"));
  expect(await screen.findByText(/watch-only wallet cannot/)).toBeInTheDocument();
  expect(screen.queryByText("Review registration")).not.toBeInTheDocument();
  view.unmount();
  render(<ZnsScreen page="petitions" />, { contextOverrides });
  expect(await screen.findByText(/No petitions on this device yet/)).toBeInTheDocument();
  expect(screen.queryByText("Create petition")).not.toBeInTheDocument();
});

it("renames the active wallet when 'Use as wallet name' is checked and shows the memo preview", async () => {
  const setSendTo = jest.fn();
  const renameWallet = jest.fn().mockResolvedValue(undefined);
  const memo = "ZNS:claim:1y:alice:" + ua;
  invoke
    .mockResolvedValueOnce({ ok: true, value: true })
    .mockResolvedValueOnce({ ok: true, value: { name: "alice", address: "utest1mint", memo } });
  render(<ZnsScreen page="my-name" />, { contextOverrides: { ...wallet, setSendTo, renameWallet } });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "Alice.zec" } });
  fireEvent.click(screen.getByText("Check availability"));
  const prepare = await screen.findByText("Review registration");
  expect(screen.getByText(memo)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("One-year quote in TAZ"), { target: { value: "0.01" } });
  const checkbox = screen.getByRole("checkbox", { name: "Use as wallet name" });
  expect(checkbox).not.toBeChecked();
  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  fireEvent.click(prepare);
  await waitFor(() => expect(renameWallet).toHaveBeenCalledWith(4, "alice.zcash"));
  expect(setSendTo).toHaveBeenCalledWith(
    expect.objectContaining({
      address: "utest1mint",
      memoString: memo,
    }),
  );
});

it("shows a local lookalike warning on Recipient Profile when a confusable name exists", async () => {
  invoke.mockResolvedValueOnce({
    ok: true,
    status: "missing",
    value: { name: "a1matymeetup", address: ua, socials: [], verified: false },
    lookalikes: [{ name: "almatymeetup", reason: "confusable" }],
  });
  render(<ZnsScreen page="profile" />, { contextOverrides: wallet });
  fireEvent.change(screen.getByLabelText("Zcash name"), { target: { value: "a1matymeetup.zcash" } });
  fireEvent.click(screen.getByText("Look up profile"));
  expect(
    await screen.findByText(/Looks very similar to almatymeetup\.zcash\. Check the full address before sending\./),
  ).toBeInTheDocument();
});
