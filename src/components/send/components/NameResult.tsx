import React, { useEffect, useState } from "react";
import cstyles from "../../common/Common.module.css";
import Utils from "../../../utils/utils";
import { isZnsAlias, mergeZnsLookalikes, resolveZnsAlias, ZnsLookalike } from "../../../utils/zns";
import { ServerChainNameEnum } from "../../appstate";
import { useI18n } from "../../../i18n/i18n";
import AlertBanner from "../../ui/AlertBanner";

/** How long the field waits after the last keystroke before it looks a name up. */
export const NAME_LOOKUP_MS = 700;

/** Text that starts like a Zcash address or URI, never a name. */
const ADDRESS_LIKE = /^(u1|utest1|uregtest1|zs1|ztestsapling|zregtestsapling|t1|t3|tm|tex|zcash:)/i;
/** A name the protocol allows, typed without its suffix. */
const BARE_NAME = /^[a-z0-9]{1,62}$/i;

/** The Zcash Name `text` would be: "maria" reads "maria.zec". Empty when it is no name. */
export const nameQueryOf = (text: string): string => {
  const typed = text.trim();
  if (!typed || ADDRESS_LIKE.test(typed)) return "";
  if (isZnsAlias(typed)) return typed.toLowerCase();
  return BARE_NAME.test(typed) ? `${typed.toLowerCase()}.zec` : "";
};

export type NameLookup =
  | { kind: "none" }
  | { kind: "loading"; name: string }
  | { kind: "found"; name: string; address: string; lookalikes?: ZnsLookalike[] }
  | { kind: "missing"; name: string }
  | { kind: "failed"; name: string };

type NameResultProps = {
  lookup: Exclude<NameLookup, { kind: "none" }>;
  /** The label of the contact that holds the address the name points to. */
  contact?: string;
  /** Saved ZNS aliases from the user's address book, for local lookalike checks. */
  contactAliases?: string[];
  onPick: (name: string, address: string) => void;
};

/** The name being looked up under the recipient field, which a found one lets the user pick. */
const NameResult: React.FC<NameResultProps> = ({ lookup, contact, contactAliases, onPick }) => {
  const { t } = useI18n();
  const line =
    lookup.kind === "loading"
      ? t("zns.looking")
      : lookup.kind === "missing"
        ? t("zns.no-holder")
        : lookup.kind === "failed"
          ? t("zns.retry")
          : `${contact ? t("zns.your-contact", { name: contact }) : t("zns.new-contact")} · ${Utils.trimToSmall(lookup.address, 6)}`;
  const tone = lookup.kind === "missing" || lookup.kind === "failed" ? cstyles.red : cstyles.sublight;
  const lookalikes =
    lookup.kind === "found" ? mergeZnsLookalikes(lookup.name, lookup.lookalikes, contactAliases) : [];
  const lookalikeText = lookalikes.map((m) => `${m.name}.zcash`).join(", ");
  const body = (
    <>
      <div>{lookup.name}</div>
      <div className={`${tone} ${cstyles.small}`}>{line}</div>
    </>
  );
  return lookup.kind === "found" ? (
    <div>
      <button
        type="button"
        aria-label={t("zns.pay", { name: lookup.name })}
        onClick={() => onPick(lookup.name, lookup.address)}
        style={{
          display: "block",
          width: "100%",
          padding: "8px 4px",
          background: "none",
          border: "none",
          color: "inherit",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        {body}
      </button>
      {lookalikes.length > 0 && (
        <AlertBanner tone="warning">
          {t(lookalikes[0].fromContacts ? "zns.lookalike-contact" : "zns.lookalike-warning", {
            names: lookalikeText,
          })}
        </AlertBanner>
      )}
    </div>
  ) : (
    <div role="status" style={{ padding: "8px 4px" }}>
      {body}
    </div>
  );
};

export default NameResult;

/**
 * Looks up the name being typed, a moment after the typing stops: found,
 * missing, or not reachable. Empty `nameQuery` (an address, or a name already
 * picked) asks nothing.
 */
export function useNameLookup(nameQuery: string, chain: ServerChainNameEnum | ""): NameLookup {
  const [lookup, setLookup] = useState<NameLookup>({ kind: "none" });
  useEffect(() => {
    if (!nameQuery) {
      setLookup({ kind: "none" });
      return;
    }
    setLookup({ kind: "loading", name: nameQuery });
    let cancelled = false;
    const id = setTimeout(async () => {
      const result = await resolveZnsAlias(nameQuery, chain);
      if (cancelled) return;
      setLookup(
        result.ok
          ? {
              kind: "found",
              name: nameQuery,
              address: result.address,
              ...(result.lookalikes?.length ? { lookalikes: result.lookalikes } : {}),
            }
          : result.reason === "network"
            ? { kind: "failed", name: nameQuery }
            : { kind: "missing", name: nameQuery },
      );
    }, NAME_LOOKUP_MS);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [nameQuery, chain]);
  return lookup;
}
