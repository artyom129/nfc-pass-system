import { IconNfc } from "./icons";

/** "04A1B2C3D4E5F6" -> "04 A1 B2 C3 D4 E5 F6", the way UIDs are printed on real cards. */
export function spacedUid(uid: string): string {
  return uid.replace(/[\s:-]/g, "").toUpperCase().match(/.{1,2}/g)?.join(" ") ?? uid;
}

/**
 * A pass card drawn in CSS: off-white plastic, a lime edge, a chip, the holder and the UID.
 * A blocked card loses its colour and gets a red edge instead.
 */
export function PassCard({
  name,
  uid,
  label,
  blocked = false,
}: {
  name: string;
  uid: string;
  label: string;
  blocked?: boolean;
}) {
  return (
    <div className={`pass${blocked ? " blocked" : ""}`}>
      <div className="pass-top">
        <span>NFC Pass</span>
        <IconNfc size={20} />
      </div>
      <span className="pass-chip" />
      <div>
        <div className="pass-name">{name}</div>
        <div className="pass-meta">
          <span>{spacedUid(uid)}</span>
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}
