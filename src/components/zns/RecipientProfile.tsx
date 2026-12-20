import React, { useEffect, useRef, useState } from "react";
import { BadgeCheckIcon, SearchIcon } from "lucide-react";
import { useI18n } from "../../i18n/i18n";
import Button from "../ui/Button";
import { StatusPill } from "../ui/Badge";
import { errorKey, recipientProfile, ProfileResult } from "./client";
import styles from "./Zns.module.css";

export function Identity({ profile, status }: ProfileResult) {
  const { t } = useI18n();
  return (
    <div className={styles.stack}>
      <div className={styles.line}>
        <strong>{profile.name}.zcash</strong>
        <StatusPill tone={profile.verified ? "accent" : "muted"} icon={profile.verified ? BadgeCheckIcon : undefined}>
          {t(profile.verified ? "zns.verified" : "zns.unverified")}
        </StatusPill>
      </div>
      <bdi className={styles.address}>{profile.address}</bdi>
      {status !== "matched" ? (
        <div className={styles.notice} role="alert">
          {t("zns.profile-" + status)}
        </div>
      ) : profile.socials.length === 0 ? (
        <span className={styles.hint}>{t("zns.no-links")}</span>
      ) : (
        profile.socials.map((social, index) => (
          <div key={index} className={styles.line}>
            <bdi className={styles.link}>{social.url}</bdi>
            <StatusPill tone={social.verified ? "accent" : "muted"}>
              {t(social.verified ? "zns.link-verified" : "zns.link-unverified")}
            </StatusPill>
          </div>
        ))
      )}
    </div>
  );
}

// The resolver only receives a full-list query. Asking a second service for
// a profile reveals the name, so do that only after a deliberate click.
export default function RecipientProfile({
  alias,
  address,
  onHold,
}: {
  alias: string;
  address: string;
  onHold: (hold: boolean) => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProfileResult>();
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const check = async () => {
    onHold(true);
    setBusy(true);
    setError("");
    try {
      const found = await recipientProfile(alias);
      if (!active.current) return;
      if (found.profile.address !== address) throw new Error("changed");
      setProfile(found);
      onHold(false);
    } catch (e) {
      if (!active.current) return;
      // Only the optional directory may fail without invalidating the
      // registry check. Other errors require a retry or a new review.
      if (e instanceof Error && e.message === "directory-unavailable") onHold(false);
      setError(errorKey(e));
    } finally {
      if (active.current) setBusy(false);
    }
  };
  return (
    <div className={styles.review} aria-live="polite">
      {profile ? (
        <Identity {...profile} />
      ) : (
        <>
          <Button variant="text" size="small" icon={SearchIcon} onClick={check} busy={busy}>
            {t("zns.check-profile", { name: alias })}
          </Button>
          <span className={styles.hint}>{t("zns.directory-note")}</span>
          {error && (
            <span role="alert" className={styles.alert}>
              {t(error)}
            </span>
          )}
        </>
      )}
    </div>
  );
}
