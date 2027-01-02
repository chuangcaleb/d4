import {
  SAME_POSITION,
  type Entry,
  type Interval,
  type Lane,
  type Point,
  type Timeline,
} from "../timeline";

export const LINE_HEIGHT_REM = 1.2;
export const INTERVAL_PADDING_REM = 0.5;
export const MIN_TEXT_LINES = 2;
export const MIN_ENTRY_HEIGHT_REM =
  (1 + MIN_TEXT_LINES) * LINE_HEIGHT_REM + 2 * INTERVAL_PADDING_REM;

const TARGET_MAX_TIMELINE_HEIGHT_REM = 128;
const TOO_CLOSE = MIN_ENTRY_HEIGHT_REM / TARGET_MAX_TIMELINE_HEIGHT_REM;

export interface Block {
  entries: Entry[];
  start: number;
  end: number;
  canPassEnd: boolean;
  reserves: "text" | "labels" | "text past the end" | "nothing";
}

export interface Layout {
  positions: number[];
  lanes: { lane: Lane; blocks: Block[] }[];
}

export function computeLayout(timeline: Timeline, isExpanded = false): Layout {
  const lanes = timeline.lanes.map((lane) => {
    const blocks =
      lane.type === "interval" ? intervalBlocks(lane.entries) : pointBlocks(lane.entries);
    return { lane, blocks: isExpanded ? blocks.map(reserveText) : blocks };
  });

  const positions = lanes
    .flatMap(({ blocks }) => blocks)
    .flatMap(({ start, end }) => [start, end])
    .concat(0, 1)
    .sort((a, b) => a - b)
    .filter((position, index, all) => position - (all[index - 1] ?? -1) >= SAME_POSITION);

  return { positions, lanes };
}

const reserveText = (block: Block): Block =>
  block.reserves === "text past the end" ? block : { ...block, reserves: "text" };

function intervalBlocks(intervals: Interval[]): Block[] {
  return intervals.map((interval) => ({
    entries: [interval],
    start: interval.start,
    end: interval.end,
    canPassEnd: false,
    reserves: interval.end - interval.start < TOO_CLOSE ? "nothing" : "text",
  }));
}

function pointBlocks(points: Point[]): Block[] {
  const blocks: Block[] = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    const start = point.position;
    const end = next?.position ?? 1;
    const block = blocks.at(-1);
    if (block && previous && start - previous.position < TOO_CLOSE) {
      block.entries.push(point);
      block.end = end;
      block.canPassEnd = !next;
    } else {
      blocks.push({ entries: [point], start, end, canPassEnd: !next, reserves: "text" });
    }
  });

  for (const block of blocks) {
    const spacePerEntry = (block.end - block.start) / block.entries.length;
    const last = points.at(-1);
    if (block.canPassEnd && last && 1 - last.position < TOO_CLOSE) {
      block.reserves = "text past the end";
    } else if (spacePerEntry < TOO_CLOSE) {
      block.reserves = "labels";
    }
  }
  return blocks;
}

export function shareLines(available: number, needed: number[]): number[] {
  const texts = needed.map((need) => ({ need, given: 0 }));
  let left = Math.max(0, available);
  for (;;) {
    const waiting = texts.filter(({ need, given }) => given < need).slice(0, left);
    if (waiting.length === 0) return texts.map(({ given }) => given);
    for (const text of waiting) text.given += 1;
    left -= waiting.length;
  }
}
