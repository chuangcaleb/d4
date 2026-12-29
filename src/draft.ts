const SOURCE_KEY = "d4.source";
const UNCHANGED_SOURCE_KEY = "d4.unchangedSource";

export class Draft {
  #storage: Pick<Storage, "getItem" | "setItem">;
  #source: string;
  #unchangedSource: string | null;

  constructor(storage: Pick<Storage, "getItem" | "setItem">, starterSource: string) {
    this.#storage = storage;
    const stored = storage.getItem(SOURCE_KEY);
    this.#source = stored ?? starterSource;
    this.#unchangedSource = stored === null ? starterSource : storage.getItem(UNCHANGED_SOURCE_KEY);
  }

  get source(): string {
    return this.#source;
  }

  /** Whether the text differs from what was last loaded or saved. */
  get isChanged(): boolean {
    return this.#source !== this.#unchangedSource;
  }

  edit(source: string) {
    if (source === this.#source) return;
    this.#source = source;
    this.#store();
  }

  load(source: string) {
    this.#source = this.#unchangedSource = withTextareaLineEndings(source);
    this.#store();
  }

  markSaved(savedSource: string) {
    this.#unchangedSource = savedSource;
    this.#store();
  }

  #store() {
    this.#storage.setItem(SOURCE_KEY, this.#source);
    if (this.#unchangedSource !== null) {
      this.#storage.setItem(UNCHANGED_SOURCE_KEY, this.#unchangedSource);
    }
  }
}

function withTextareaLineEndings(source: string): string {
  return source.replace(/\r\n?/g, "\n");
}
