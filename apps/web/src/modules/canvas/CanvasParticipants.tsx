import { canvasParticipantSchema, type CanvasParticipant } from "@trace/shared";
import styles from "./CanvasView.module.css";

export function canvasPeople(
  states: Record<string, unknown>[],
  previous: CanvasParticipant[],
) {
  const participants = new Map<string, CanvasParticipant>();
  for (const { user } of states) {
    const parsed = canvasParticipantSchema.safeParse(user);
    if (parsed.success) participants.set(parsed.data.id, parsed.data);
  }
  const next = [...participants.values()];
  return previous.length === next.length &&
    previous.every((person, index) => {
      const peer = next[index];
      return (
        person.id === peer.id &&
        person.name === peer.name &&
        person.access === peer.access &&
        person.color === peer.color
      );
    })
    ? previous
    : next;
}

export function CanvasParticipants({
  people,
  selfId,
}: {
  people: CanvasParticipant[];
  selfId?: string;
}) {
  const label = (person: CanvasParticipant) =>
    `${person.name}${person.id === selfId ? " (you)" : ""} · ${person.access === "editor" ? "Editing" : "Viewing"}`;

  const visible = people.slice(0, 4);
  const remaining = people.slice(4);
  return (
    <ul className={styles.participants} aria-label="People in this canvas">
      {visible.map((person) => (
        <li
          key={person.id}
          className={styles.avatar}
          title={label(person)}
          style={{ backgroundColor: person.color }}
        >
          <span aria-hidden="true">
            {person.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => Array.from(word)[0])
              .join("")
              .toUpperCase()}
          </span>
          <span className="sr-only">{label(person)}</span>
        </li>
      ))}
      {remaining.length > 0 && (
        <li
          className={`${styles.avatar} ${styles.overflowAvatar}`}
          title={remaining.map(label).join("\n")}
        >
          <span aria-hidden="true">+{remaining.length}</span>
          <span className="sr-only">{remaining.map(label).join(", ")}</span>
        </li>
      )}
    </ul>
  );
}
