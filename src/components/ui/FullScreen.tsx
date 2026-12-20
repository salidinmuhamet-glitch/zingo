import React from "react";
import APP_VERSION from "../../version";
import BrandMark from "./BrandMark";
import styles from "./Overlay.module.css";

type FullScreenProps = {
  children: React.ReactNode;
  /** wide: a fatal error with its details, left aligned. */
  size?: "regular" | "wide";
  role?: "alert";
};

/** Shared entry layout. The illustration is decorative and carries no wallet state. */
const FullScreen = ({ children, size = "regular", role }: FullScreenProps) => (
  <div className={styles.fullScreen}>
    <div className={styles.entry}>
      <div className={`${styles.fullScreenCard} ${size === "wide" ? styles.fullScreenWide : ""}`}>
        <header className={styles.brand}>
          <BrandMark className={styles.mark} />
          <h1>Zingo PC</h1>
        </header>
        <div className={styles.entryBody} role={role}>
          {children}
        </div>
        <span className={styles.build}>v{APP_VERSION}</span>
      </div>
      <div className={styles.valley} aria-hidden="true" />
    </div>
  </div>
);

export default FullScreen;
