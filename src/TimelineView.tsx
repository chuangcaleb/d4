import type { CSSProperties } from "react";
import type { Entry, Lane, Timeline } from "./timeline";

const percent = (position: number) => `${position * 100}%`;

export function TimelineView({ timeline }: { timeline: Timeline }) {
  const { title, lanes } = timeline;
  const points = lanes.flatMap((lane) =>
    lane.type === "point" ? lane.entries.map((point) => ({ lane: lane.key, ...point })) : [],
  );
  return (
    <>
      {title && <h1>{title}</h1>}
      <div className="scroller" role="region" aria-label="Timeline" tabIndex={0}>
        <div className="timeline" style={{ "--lanes": lanes.length } as CSSProperties}>
          <div className="guides" aria-hidden="true">
            {points.map(({ lane, key, position }) => (
              <div key={`${lane}.${key}`} style={{ top: percent(position) }} />
            ))}
          </div>
          {lanes.map((lane, index) => (
            <LaneView key={lane.key} lane={lane} column={index + 1} />
          ))}
        </div>
      </div>
    </>
  );
}

function LaneView({ lane, column }: { lane: Lane; column: number }) {
  return (
    <section className="lane" style={{ gridColumn: column }}>
      <h2>{lane.label}</h2>
      <ol>
        {lane.type === "interval"
          ? lane.entries.map((interval) => (
              <li
                key={interval.key}
                className="interval"
                style={{
                  top: percent(interval.start),
                  height: percent(interval.end - interval.start),
                }}
              >
                <EntryText entry={interval} />
              </li>
            ))
          : lane.entries.map((point) => (
              <li key={point.key} className="point" style={{ top: percent(point.position) }}>
                <EntryText entry={point} />
              </li>
            ))}
      </ol>
    </section>
  );
}

function EntryText({ entry }: { entry: Entry }) {
  return (
    <div className="text">
      <h3>{entry.label}</h3>
      {entry.text ? <p>{entry.text}</p> : <p className="no-text">No text yet</p>}
    </div>
  );
}
