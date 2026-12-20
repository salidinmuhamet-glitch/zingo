import React, { useState } from "react";
import { FingerprintIcon, LockKeyholeIcon } from "lucide-react";
import { useI18n } from "../../i18n/i18n";
import AlertBanner from "../ui/AlertBanner";
import Button from "../ui/Button";
import FullScreen from "../ui/FullScreen";
import Icon from "../ui/Icon";
import styles from "./LockScreen.module.css";

const { ipcRenderer } = window.electronAPI;

type Props = {
  onUnlock: () => void;
};

/** Before anything opens, when app security asks for it: the device's own authentication. */
const LockScreen: React.FC<Props> = ({ onUnlock }) => {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleUnlock = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const result: { success: boolean } = await ipcRenderer.invoke("auth:verify", "Unlock Zingo PC");
      if (result.success) {
        onUnlock();
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <FullScreen>
      <span className={styles.tile} aria-hidden="true">
        <Icon icon={LockKeyholeIcon} size="2x" />
      </span>
      <h2 className={styles.title}>{t("lock.title")}</h2>
      <p className={styles.text}>{t("lock.text")}</p>
      {failed && (
        <AlertBanner tone="danger" className={styles.failed}>
          {t("lock.failed")}
        </AlertBanner>
      )}
      <Button variant="primary" icon={FingerprintIcon} onClick={handleUnlock} busy={loading} className={styles.unlock}>
        {loading ? t("lock.authenticating") : t("lock.unlock")}
      </Button>
    </FullScreen>
  );
};

export default LockScreen;
