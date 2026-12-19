import React, { useContext, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AtSignIcon, ExternalLinkIcon, FilePenLineIcon, SearchIcon, SendIcon } from "lucide-react";
import type { Petition, Profile, ZnsKit } from "../../../zns-kit";
import { ContextApp } from "../../context/ContextAppState";
import { useI18n } from "../../i18n/i18n";
import { shell } from "../../electronBridge";
import routes from "../../constants/routes.json";
import { ServerChainNameEnum, ToAddrClass } from "../appstate";
import Screen from "../ui/Screen";
import { Card, Inset } from "../ui/Card";
import { Badge, StatusPill } from "../ui/Badge";
import AlertBanner from "../ui/AlertBanner";
import Button from "../ui/Button";
import TextField, { TextArea } from "../ui/TextField";
import Select from "../ui/Select";
import { Checkbox } from "../ui/Choice";
import { kit, errorKey, listPetitions } from "./client";
import { Identity } from "./RecipientProfile";
import styles from "./Zns.module.css";

type Page = "profile" | "my-name" | "petitions";

export default function ZnsScreen({ page }: { page: Page }) {
  const { currentWallet, currentWalletOpenError } = useContext(ContextApp);
  const { t } = useI18n();
  if (currentWalletOpenError || currentWallet?.chain_name !== ServerChainNameEnum.testChainName) {
    return <Navigate replace to={routes.DASHBOARD} />;
  }
  // Throw away results and pending callbacks when the active wallet changes.
  return (
    <Screen key={currentWallet.id} title={t(`zns.${page}`)} aside={<Badge tone="zns">ZNS · Testnet</Badge>}>
      {page === "petitions" ? <Petitions /> : <Lookup key={page} register={page === "my-name"} />}
    </Screen>
  );
}

function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  function reset() {
    request.current++;
    setBusy(false);
    setError("");
  }
  async function run<T>(load: () => Promise<T>, apply: (result: T) => void) {
    const token = ++request.current;
    setBusy(true);
    setError("");
    try {
      const result = await load();
      if (request.current === token) apply(result);
    } catch (e) {
      if (request.current === token) setError(errorKey(e));
    } finally {
      if (request.current === token) setBusy(false);
    }
  }
  return { busy, error, reset, run };
}

function Lookup({ register }: { register: boolean }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { addressesUnified, currentWallet, readOnly, renameWallet, setSendTo, sendPageState } =
    useContext(ContextApp);
  const [name, setName] = useState("");
  const [profile, setProfile] = useState<Profile>();
  const [available, setAvailable] = useState<boolean>();
  const [selected, setSelected] = useState("");
  const [quote, setQuote] = useState("");
  const [useAsWalletName, setUseAsWalletName] = useState(false);
  const { busy, error, reset, run } = useTask();
  const addresses = addressesUnified.filter((a) => a.has_orchard && a.encoded_address.startsWith("utest1"));
  const address = selected || addresses[0]?.encoded_address || "";
  const existingDraft = sendPageState.toaddrs.some(ToAddrClass.hasContent);
  const zats = /^\d{1,8}(?:[.,]\d{1,8})?$/.test(quote.trim()) ? Math.round(Number(quote.replace(",", ".")) * 1e8) : 0;
  const validQuote = zats > 0 && Number.isSafeInteger(zats) && zats <= 21000000 * 1e8;
  const canonical = name.trim().toLowerCase().replace(/\.(zcash|zec)$/, "");
  const memoPreview = canonical && address ? `ZNS:claim:1y:${canonical}:${address}` : "";
  const lookup = () => {
    setAvailable(undefined);
    setProfile(undefined);
    if (register) void run(() => kit.isNameAvailable(name), setAvailable);
    else void run(() => kit.getProfile(name), setProfile);
  };

  return (
    <Card className={styles.panel}>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          lookup();
        }}
      >
        <TextField
          label={t("zns.name")}
          placeholder="almatymeetup.zcash"
          autoComplete="off"
          spellCheck={false}
          value={name}
          maxLength={68}
          help={t(register ? "zns.name-hint" : "zns.directory-note")}
          onChange={(e) => {
            reset();
            setName(e.target.value);
            setProfile(undefined);
            setAvailable(undefined);
            setQuote("");
          }}
        />
        <div className={styles.actions}>
          <Button variant="primary" type="submit" icon={SearchIcon} disabled={!name.trim()} busy={busy}>
            {t(register ? "zns.check" : "zns.lookup")}
          </Button>
        </div>
      </form>
      {error && <AlertBanner tone="warning">{t(error)}</AlertBanner>}
      {profile && (
        <Inset className={styles.stack} aria-live="polite">
          <Identity profile={profile} />
          <span className={styles.address}>{profile.address}</span>
          {!readOnly && (
            <div className={styles.actions}>
              <Button
                variant="secondary"
                icon={SendIcon}
                onClick={() => {
                  setSendTo({ address: profile.address, znsAlias: profile.name + ".zcash" });
                  navigate(routes.SEND);
                }}
              >
                {t("zns.use")}
              </Button>
            </div>
          )}
        </Inset>
      )}
      {available === false && <AlertBanner tone="info">{t("zns.taken")}</AlertBanner>}
      {available && (
        <>
          <div className={styles.line}>
            <StatusPill tone="accent">{t("zns.available")}</StatusPill>
            <span className={styles.hint}>{t("zns.term")}</span>
          </div>
          {readOnly || !addresses.length || existingDraft ? (
            <AlertBanner tone="warning">
              {t(readOnly ? "zns.read-only" : existingDraft ? "zns.draft" : "zns.no-address")}
            </AlertBanner>
          ) : (
            <>
              <Select
                label={t("zns.recipient")}
                value={address}
                disabled={busy}
                onChange={(e) => setSelected(e.target.value)}
                options={addresses.map((a) => ({
                  value: a.encoded_address,
                  label: a.encoded_address.slice(0, 20) + "…" + a.encoded_address.slice(-10),
                }))}
              />
              <div className={styles.address}>{address}</div>
              <AlertBanner tone="warning">{t("zns.public")}</AlertBanner>
              <TextField
                label={t("zns.quote")}
                inputMode="decimal"
                value={quote}
                disabled={busy}
                placeholder="0.00000000"
                onChange={(e) => setQuote(e.target.value)}
                tone={quote && !validQuote ? "invalid" : "neutral"}
                help={t("zns.quote-note")}
              />
              {memoPreview && (
                <Inset className={styles.stack}>
                  <span className={styles.hint}>{t("zns.memo-preview")}</span>
                  <span className={styles.address}>{memoPreview}</span>
                </Inset>
              )}
              <Checkbox
                checked={useAsWalletName}
                disabled={busy}
                onChange={(e) => setUseAsWalletName(e.target.checked)}
                label={t("zns.use-wallet-name")}
              />
              <div className={styles.actions}>
                <Button
                  variant="primary"
                  icon={AtSignIcon}
                  disabled={!addresses.some((a) => a.encoded_address === address) || !validQuote}
                  busy={busy}
                  onClick={() =>
                    run(
                      async () => {
                        const claim = await kit.registerName(name, address);
                        if (useAsWalletName && currentWallet?.id !== undefined) {
                          await renameWallet(currentWallet.id, `${claim.name}.zcash`);
                        }
                        return claim;
                      },
                      (claim) => {
                        setSendTo({
                          address: claim.address,
                          amount: zats / 1e8,
                          memoString: claim.memo,
                          label: t("zns.claim", { name: claim.name }),
                        });
                        navigate(routes.SEND);
                      },
                    )
                  }
                >
                  {t("zns.prepare")}
                </Button>
                <Button
                  variant="text"
                  icon={ExternalLinkIcon}
                  onClick={() => shell.openExternal("https://testnet.zcashnames.com/")}
                >
                  {t("zns.price")}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function Petitions() {
  const { t, language } = useI18n();
  const { readOnly } = useContext(ContextApp);
  const [items, setItems] = useState<Petition[]>([]);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState("");
  const [signatures, setSignatures] = useState<Awaited<ReturnType<ZnsKit["getSignatures"]>>>([]);
  const { error, busy, run } = useTask();
  useEffect(() => {
    let stopped = false;
    void run(listPetitions, (list) => {
      if (!stopped) setItems(list);
    });
    return () => {
      stopped = true;
    };
    // Read once for this wallet. Writes below update the list in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function view(id: string) {
    void run(
      () => kit.getSignatures(id),
      (entries) => {
        setSelected(id);
        setSignatures(entries);
      },
    );
  }
  return (
    <>
      <Card className={styles.panel}>
        <h2 className={styles.title}>{t("zns.local")}</h2>
        <span className={styles.hint}>{t("zns.ownership")}</span>
        {readOnly ? (
          <AlertBanner tone="info">{t("zns.read-only")}</AlertBanner>
        ) : (
          <>
            <TextField
              label={t("zns.holder")}
              placeholder="yourname.zcash"
              value={name}
              autoComplete="off"
              spellCheck={false}
              maxLength={68}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
            />
            <TextArea
              label={t("zns.text")}
              labelAside={`${text.length}/512`}
              rows={3}
              maxLength={512}
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
            />
            <div className={styles.actions}>
              <Button
                variant="primary"
                icon={FilePenLineIcon}
                busy={busy}
                disabled={!name.trim() || !text.trim()}
                onClick={() =>
                  run(
                    () => kit.createPetition(name, text),
                    (created) => {
                      setItems([created, ...items]);
                      setText("");
                      setSelected(created.id);
                      setSignatures([]);
                    },
                  )
                }
              >
                {t("zns.create")}
              </Button>
            </div>
          </>
        )}
        {error && <AlertBanner tone="warning">{t(error)}</AlertBanner>}
        {!busy && !error && items.length === 0 && <span className={styles.hint}>{t("zns.empty")}</span>}
      </Card>
      {items.map((item) => (
        <Card key={item.id} className={styles.panel}>
          <div className={styles.line}>
            <strong>{item.name}.zcash</strong>
            <span className={styles.hint}>{new Date(item.createdAt).toLocaleDateString(language)}</span>
          </div>
          <div className={styles.body}>{item.text}</div>
          <div className={styles.actions}>
            {!readOnly && (
              <Button
                variant="secondary"
                disabled={!name.trim() || busy}
                onClick={() =>
                  run(
                    async () => {
                      await kit.signPetition(item.id, name);
                      return kit.getSignatures(item.id);
                    },
                    (entries) => {
                      setItems(items.map((p) => (p.id === item.id ? { ...p, count: entries.length } : p)));
                      setSelected(item.id);
                      setSignatures(entries);
                    },
                  )
                }
              >
                {t("zns.sign")}
              </Button>
            )}
            <Button variant="text" disabled={busy} onClick={() => view(item.id)}>
              {t("zns.signatures", { n: item.count })}
            </Button>
          </div>
          {selected === item.id && (
            <Inset aria-live="polite">
              {!signatures.length && <span className={styles.hint}>{t("zns.no-signatures")}</span>}
              <ul className={styles.signatures}>
                {signatures.map((entry) => (
                  <li key={entry.name} className={styles.stack}>
                    <div className={styles.line}>
                      <strong>{entry.name}.zcash</strong>
                      <StatusPill tone={entry.valid ? "accent" : "danger"}>
                        {t(entry.valid ? "zns.valid" : "zns.invalid")}
                      </StatusPill>
                      <span className={styles.hint}>{new Date(entry.signedAt).toLocaleString(language)}</span>
                    </div>
                    <details>
                      <summary>{t("zns.receipt")}</summary>
                      <div className={styles.address}>{entry.address}</div>
                      <div className={styles.address}>{entry.signature}</div>
                    </details>
                  </li>
                ))}
              </ul>
            </Inset>
          )}
        </Card>
      ))}
    </>
  );
}
