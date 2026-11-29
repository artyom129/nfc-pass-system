"use client";

import { useI18n } from "@/lib/i18n";
import { PassCard } from "./PassCard";

// The demo card from `python -m app.seed`, so the picture matches the data you log in to.
const DEMO_HOLDER = "Emily Carter";
const DEMO_UID = "04A1B2C3D4E5F6";

/**
 * The right half of the login screen: a pass card settling onto a wall reader,
 * and the reader's LED turning green a beat later. It plays once, on load.
 */
export function PassScene() {
  const { t } = useI18n();

  return (
    <aside className="login-aside" aria-hidden>
      <div className="scene">
        <div className="scene-reader">
          <span className="reader-led" />
          <i />
        </div>
        <PassCard name={DEMO_HOLDER} uid={DEMO_UID} label={t.roles.student} />
      </div>

      <div>
        <h2>{t.auth.sceneTitle}</h2>
        <p>{t.auth.sceneText}</p>
      </div>
    </aside>
  );
}
