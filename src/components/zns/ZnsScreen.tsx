import React, { useContext, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AtSignIcon,
  CheckCircle2Icon,
  ContactRoundIcon,
  ExternalLinkIcon,
  FilePenLineIcon,
  FlaskConicalIcon,
  Globe2Icon,
  InfoIcon,
  NotebookPenIcon,
  PenLineIcon,
  SearchIcon,
  SendIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import type { Petition, ZnsKit } from "../../../zns-kit";
import { ContextApp } from "../../context/ContextAppState";
import { useI18n } from "../../i18n/i18n";
import { shell } from "../../electronBridge";
import routes from "../../constants/routes.json";
import { ServerChainNameEnum, ToAddrClass } from "../appstate";
import Screen from "../ui/Screen";
import Avatar from "../ui/Avatar";
import Icon from "../ui/Icon";
import { Card, Inset } from "../ui/Card";
import { Badge, StatusPill } from "../ui/Badge";
import AlertBanner from "../ui/AlertBanner";
import Button from "../ui/Button";
import TextField, { TextArea } from "../ui/TextField";
import Select from "../ui/Select";
import { Checkbox } from "../ui/Choice";
import {
  kit,
  errorKey,
  listPetitions,
  ownedName,
  OwnedName,
  recipientProfile,
  ProfileResult,
  boardOrigin,
  verifyDevice,
  DeviceState,
} from "./client";
import { Identity } from "./RecipientProfile";
import styles from "./Zns.module.css";

type Page = "profile" | "my-name" | "petitions";
type RenameWallet = (id: number, alias: string) => Promise<void>;

export default function ZnsScreen({ page, renameWallet }: { page: Page; renameWallet?: RenameWallet }) {
  const { currentWallet, currentWalletOpenError } = useContext(ContextApp);
  const { t } = useI18n();
  if (currentWalletOpenError || currentWallet?.chain_name !== ServerChainNameEnum.testChainName) {
    return <Navigate replace to={routes.DASHBOARD} />;
  }
  // Throw away results and pending callbacks when the active wallet changes.
  return (
    <Screen
      key={currentWallet.id}
      title={t(`zns.${page}`)}
      aside={
        <Badge tone="zns" icon={FlaskConicalIcon} className={styles.network}>
          ZNS · Testnet
        </Badge>
      }
    >
      {page === "petitions" ? (
        <Petitions />
      ) : (
        <Lookup key={page} register={page === "my-name"} renameWallet={renameWallet} />
      )}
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

/** Decorative name sample only. No registry or directory access as the user types. */
function NamePreview({ label, register }: { label: string; register: boolean }) {
  const { t } = useI18n();
  const display = /^[a-z0-9]{1,62}$/.test(label) ? label : "";
  return (
    <div className={`${styles.preview} ${register ? styles.valley : styles.beacon}`} aria-hidden="true">
      {register && (
        <div className={styles.previewLabel}>
          <Icon icon={AtSignIcon} size="md" />
          {t("zns.preview")}
        </div>
      )}
      <div className={styles.previewName}>
        {register ? (
          <bdi className={display.length > 18 ? styles.longName : undefined}>{display}.zcash</bdi>
        ) : (
          <span>Zcash.me</span>
        )}
      </div>
    </div>
  );
}

function Lookup({ register, renameWallet }: { register: boolean; renameWallet?: RenameWallet }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const {
    addressesUnified,
    readOnly,
    setSendTo,
    sendPageState,
    currentWallet,
    renameWallet: ctxRenameWallet,
  } = useContext(ContextApp);
  const doRenameWallet = renameWallet ?? ctxRenameWallet;
  const [name, setName] = useState("");
  const [profileResult, setProfile] = useState<ProfileResult>();
  const [registration, setRegistration] = useState<OwnedName>();
  const [renamed, setRenamed] = useState(false);
  const [available, setAvailable] = useState<boolean>();
  const [selected, setSelected] = useState("");
  const [quote, setQuote] = useState("");
  const [useAsWalletName, setUseAsWalletName] = useState(false);
  const { busy, error, reset, run } = useTask();
  const addresses = addressesUnified.filter((a) => a.has_orchard && a.encoded_address.startsWith("utest1"));
  const address = selected || addresses[0]?.encoded_address || "";
  const existingDraft = sendPageState.toaddrs.some(ToAddrClass.hasContent);
  const blocked = readOnly || !addresses.length || existingDraft;
  const zats = /^\d{1,8}(?:[.,]\d{1,8})?$/.test(quote.trim()) ? Math.round(Number(quote.replace(",", ".")) * 1e8) : 0;
  const validQuote = zats > 0 && Number.isSafeInteger(zats) && zats <= 21000000 * 1e8;
  const canonical = name
    .trim()
    .toLowerCase()
    .replace(/\.(zcash|zec)$/, "");
  const memoPreview = canonical && address ? `ZNS:claim:1y:${canonical}:${address}` : "";
  const lookup = () => {
    setAvailable(undefined);
    setProfile(undefined);
    setRegistration(undefined);
    setRenamed(false);
    if (register) {
      void run(
        async () => {
          if (await kit.isNameAvailable(name)) return { available: true };
          if (!readOnly) {
            try {
              return { available: false, owned: await ownedName(name) };
            } catch (err) {
              if (!(err instanceof Error && err.message === "not-owner")) throw err;
            }
          }
          return { available: false };
        },
        (result) => {
          setAvailable(result.available);
          setRegistration(result.owned);
        },
      );
    } else void run(() => recipientProfile(name), setProfile);
  };

  return (
    <div className={styles.lookup}>
      <Card className={styles.searchPanel}>
        <div className={styles.heading}>
          <span className={styles.tile}>
            <Icon icon={register ? AtSignIcon : ContactRoundIcon} size="token-lg" />
          </span>
          <h2 className={styles.title}>{t(register ? "zns.claim-title" : "zns.recipient-title")}</h2>
        </div>
        <form
          className={styles.lookupForm}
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
            className={styles.lookupInput}
            onChange={(e) => {
              reset();
              setName(e.target.value);
              setProfile(undefined);
              setRegistration(undefined);
              setRenamed(false);
              setAvailable(undefined);
              setQuote("");
            }}
          />
          <Button
            variant="primary"
            type="submit"
            icon={SearchIcon}
            disabled={!name.trim()}
            busy={busy}
            className={styles.searchAction}
          >
            {t(register ? "zns.check" : "zns.lookup")}
          </Button>
        </form>
        {error && <AlertBanner tone="warning">{t(error)}</AlertBanner>}
        {available === false && !registration && <AlertBanner tone="info">{t("zns.taken")}</AlertBanner>}
        {register && (
          <div className={styles.reminder}>
            <Icon icon={InfoIcon} size="md" />
            <span>{t("zns.claim-help")}</span>
          </div>
        )}
        {available && !blocked && memoPreview && (
          <Inset className={styles.dataBlock} aria-live="polite">
            <span className={styles.hint}>{t("zns.memo-preview")}</span>
            <span className={styles.address}>{memoPreview}</span>
          </Inset>
        )}
      </Card>
      {!profileResult && !registration && !available && <NamePreview label={canonical} register={register} />}
      {profileResult && (
        <Card className={styles.panel} aria-live="polite">
          <Identity {...profileResult} />
          {!readOnly && (
            <div className={styles.actions}>
              <Button
                variant="secondary"
                icon={SendIcon}
                onClick={() => {
                  setSendTo({
                    address: profileResult.profile.address,
                    znsAlias: profileResult.profile.name + ".zcash",
                  });
                  navigate(routes.SEND);
                }}
              >
                {t("zns.use")}
              </Button>
            </div>
          )}
        </Card>
      )}
      {registration && currentWallet && (
        <Card className={styles.panel} aria-live="polite">
          <div className={styles.stack}>
            <h2 className={styles.title}>{registration.name}.zcash</h2>
            <StatusPill tone="accent" icon={CheckCircle2Icon}>
              {t("zns.owned")}
            </StatusPill>
          </div>
          <div className={styles.dataBlock}>
            <span className={styles.hint}>{t("zns.recipient")}</span>
            <bdi className={styles.address}>{registration.address}</bdi>
          </div>
          <div className={styles.dataBlock}>
            <span className={styles.hint}>{t("zns.mint-block", { height: registration.height })}</span>
            <bdi className={styles.address}>{registration.txid}</bdi>
          </div>
          {renamed || currentWallet.alias === registration.name + ".zcash" ? (
            <strong>{t("zns.renamed")}</strong>
          ) : (
            <div className={styles.actions}>
              <Button
                variant="primary"
                icon={AtSignIcon}
                busy={busy}
                onClick={() =>
                  run(
                    async () => {
                      const latest = await ownedName(registration.name);
                      if (latest.address !== registration.address || latest.txid !== registration.txid)
                        throw new Error("changed");
                      return latest;
                    },
                    (latest) => {
                      void run(
                        () => doRenameWallet(currentWallet.id, latest.name + ".zcash"),
                        () => setRenamed(true),
                      );
                    },
                  )
                }
              >
                {t("zns.rename")}
              </Button>
            </div>
          )}
        </Card>
      )}
      {available && (
        <Card className={styles.claimPanel}>
          <div className={styles.availability} aria-live="polite">
            <StatusPill tone="accent" icon={CheckCircle2Icon}>
              {t("zns.available")}
            </StatusPill>
            <span className={styles.hint}>{t("zns.term")}</span>
          </div>
          {blocked ? (
            <AlertBanner tone="warning">
              {t(readOnly ? "zns.read-only" : existingDraft ? "zns.draft" : "zns.no-address")}
            </AlertBanner>
          ) : (
            <>
              <div className={styles.addressChoice}>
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
              </div>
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
                          await doRenameWallet(currentWallet.id, `${claim.name}.zcash`);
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
                  onClick={() => {
                    const label = name
                      .trim()
                      .toLowerCase()
                      .replace(/\.(zec|zcash)$/, "");
                    if (/^[a-z0-9]{1,62}$/.test(label))
                      shell.openExternal("https://testnet.zcashnames.com/claim/" + label);
                  }}
                >
                  {t("zns.price")}
                </Button>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}

function Petitions() {
  const { t, language } = useI18n();
  const formatDate = (stamp: number, time = false) =>
    new Intl.DateTimeFormat(language || "en", {
      dateStyle: "medium",
      ...(time ? { timeStyle: "short" as const } : {}),
    }).format(stamp);
  const { readOnly } = useContext(ContextApp);
  const [items, setItems] = useState<Petition[]>([]);
  const [board, setBoard] = useState<string | null | undefined>();
  const [proof, setProof] = useState<DeviceState>();
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState("");
  const [signatures, setSignatures] = useState<Awaited<ReturnType<ZnsKit["getSignatures"]>>>([]);
  const { error, busy, run, reset } = useTask();
  const needsProof =
    board === undefined || (!!board && (proof?.state !== "verified" || (proof.expiresAt ?? 0) <= Date.now()));
  function refresh() {
    void run(
      () => Promise.all([boardOrigin(), listPetitions()]),
      ([origin, list]) => {
        setBoard(origin);
        setItems(list);
        setSelected("");
        setSignatures([]);
      },
    );
  }
  useEffect(() => {
    refresh();
    // Refresh on mount and on demand. useTask drops late responses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function view(id: string) {
    void run(
      () => kit.getSignatures(id),
      (entries) => {
        setItems((rows) => rows.map((p) => (p.id === id ? { ...p, count: entries.filter((e) => e.valid).length } : p)));
        setSelected(id);
        setSignatures(entries);
      },
    );
  }
  return (
    <div className={styles.board}>
      <div className={styles.boardIntro}>
        <span className={styles.tile}>
          <Icon icon={board ? Globe2Icon : NotebookPenIcon} size="token-lg" />
        </span>
        <div className={styles.boardInfo}>
          <div className={styles.line}>
            <h2 className={styles.boardTitle}>{t(board === null ? "zns.local" : "zns.shared")}</h2>
            {board && <span className={styles.address}>{board}</span>}
          </div>
          <span className={styles.hint}>{t(board === null ? "zns.ownership" : "zns.board-privacy")}</span>
        </div>
        <Button variant="quiet" icon={RefreshCwIcon} size="small" onClick={refresh} disabled={busy}>
          {t("zns.refresh")}
        </Button>
      </div>
      {error && <AlertBanner tone="warning">{t(error)}</AlertBanner>}
      <div className={readOnly ? styles.stack : styles.boardColumns}>
        {readOnly ? (
          <AlertBanner tone="info">{t("zns.read-only")}</AlertBanner>
        ) : (
          <Card className={styles.panel}>
            <h2 className={styles.boardTitle}>{t("zns.new-petition")}</h2>
            <TextField
              label={t("zns.holder")}
              placeholder="yourname.zcash"
              value={name}
              autoComplete="off"
              spellCheck={false}
              maxLength={68}
              disabled={busy}
              onChange={(e) => {
                reset();
                setProof(undefined);
                setName(e.target.value);
              }}
            />
            {board && (
              <Inset className={styles.stack} aria-live="polite">
                {proof?.state === "verified" && !needsProof ? (
                  <div className={styles.line}>
                    <StatusPill tone="accent" icon={ShieldCheckIcon}>
                      {t("zns.proof-ok")}
                    </StatusPill>
                    <strong>{proof.name}.zcash</strong>
                    {proof.expiresAt && (
                      <span className={styles.hint}>
                        {t("zns.valid-until", { date: formatDate(proof.expiresAt, true) })}
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    <span className={styles.hint}>
                      {t(proof?.state === "pending" ? "zns.proof-wait" : "zns.proof-help")}
                    </span>
                    <div className={styles.actions}>
                      <Button
                        variant="secondary"
                        icon={ShieldCheckIcon}
                        disabled={!name.trim() || busy}
                        onClick={() => run(() => verifyDevice(name, true), setProof)}
                      >
                        {t(proof?.state === "pending" ? "zns.check-memo" : "zns.verify")}
                      </Button>
                    </div>
                  </>
                )}
              </Inset>
            )}
            <TextArea
              label={t("zns.text")}
              labelAside={<span className={styles.hint}>{text.length}/512</span>}
              rows={4}
              maxLength={512}
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
            />
            <div className={styles.createAction}>
              <Button
                variant="primary"
                icon={FilePenLineIcon}
                busy={busy}
                disabled={!name.trim() || !text.trim() || needsProof}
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
          </Card>
        )}
        <div className={styles.feed}>
          <div className={styles.line}>
            <h2 className={styles.boardTitle}>{t("zns.feed")}</h2>
            {items.length > 0 && <Badge tone="muted">{items.length}</Badge>}
          </div>
          {!busy && !error && items.length === 0 && (
            <div className={styles.empty}>
              <Icon icon={NotebookPenIcon} size="2x" />
              <span>{t(board ? "zns.empty-board" : "zns.empty")}</span>
            </div>
          )}
          {items.map((item) => (
            <Card as="article" key={item.id} className={styles.petition}>
              <div className={styles.author}>
                <Avatar name={item.name} tone="neutral" />
                <strong>{item.name}.zcash</strong>
                <span className={styles.hint}>{formatDate(item.createdAt)}</span>
              </div>
              <div className={styles.body}>{item.text}</div>
              <div className={styles.petitionActions}>
                {!readOnly && (
                  <Button
                    variant="secondary"
                    icon={PenLineIcon}
                    disabled={!name.trim() || busy || needsProof}
                    onClick={() =>
                      run(
                        async () => {
                          await kit.signPetition(item.id, name);
                          return kit.getSignatures(item.id);
                        },
                        (entries) => {
                          setItems(
                            items.map((p) =>
                              p.id === item.id ? { ...p, count: entries.filter((e) => e.valid).length } : p,
                            ),
                          );
                          setSelected(item.id);
                          setSignatures(entries);
                        },
                      )
                    }
                  >
                    {t("zns.sign")}
                  </Button>
                )}
                <Button variant="text" icon={UsersIcon} disabled={busy} onClick={() => view(item.id)}>
                  {t("zns.signatures", { n: item.count })}
                </Button>
              </div>
              {selected === item.id && (
                <Inset aria-live="polite">
                  {!signatures.length && <span className={styles.hint}>{t("zns.no-signatures")}</span>}
                  <ul className={styles.signatures}>
                    {signatures.map((entry) => (
                      <li key={entry.name} className={styles.signature}>
                        <div className={styles.line}>
                          <strong>{entry.name}.zcash</strong>
                          <StatusPill
                            tone={entry.valid ? "accent" : "danger"}
                            icon={entry.valid ? ShieldCheckIcon : undefined}
                          >
                            {t(entry.valid ? (board ? "zns.signature-ok" : "zns.valid") : "zns.invalid")}
                          </StatusPill>
                          <span className={styles.hint}>{formatDate(entry.signedAt, true)}</span>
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
        </div>
      </div>
    </div>
  );
}
