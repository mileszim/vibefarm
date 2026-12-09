import { LEVEL_INFO, NEED_INFO, SCALE_INFO, STATUS_INFO, type Level, type Need, type Scale, type Status } from "@vibefarm/knowledge";

const pill = "inline-flex items-center rounded-full px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wider whitespace-nowrap";

const LEVEL_STYLE: Record<Level, string> = {
  must: "bg-must-soft text-must",
  should: "bg-should-soft text-should",
  consider: "bg-consider-soft text-consider",
};

export function LevelBadge({ level }: { level: Level }) {
  return (
    <span className={`${pill} ${LEVEL_STYLE[level]}`} title={LEVEL_INFO[level]}>
      {level}
    </span>
  );
}

const outline = "inline-flex items-center rounded-full border border-line px-2 py-0.5 text-xs text-muted whitespace-nowrap";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={outline} title={STATUS_INFO[status]}>
      {status}
    </span>
  );
}

export function NeedBadge({ need }: { need: Need }) {
  return (
    <span
      className={`${outline} ${need === "required" ? "border-leaf text-leaf" : need === "optional" ? "border-dashed" : ""}`}
      title={NEED_INFO[need]}
    >
      {need}
    </span>
  );
}

export function ScaleBadge({ scale }: { scale: Scale }) {
  if (scale === "small") return null;
  return (
    <span className={outline} title={SCALE_INFO[scale]}>
      {scale} scale and up
    </span>
  );
}
