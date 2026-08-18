/**
 * Everything no schema parses. The format itself is declared by the Zod schemas in
 * `core/schema/` and its types are `z.infer` of them (DR-029).
 */

/** `04 §4.1`. */
export type Severity = 'error' | 'warning' | 'info';

/** Every error must carry one, or it is a warning — an error with nowhere to point is an error nobody finds. */
export type DiagnosticTarget =
  | { readonly kind: 'slot'; readonly key: string }
  | { readonly kind: 'link'; readonly from: string; readonly to: string }
  | { readonly kind: 'interval'; readonly key: string }
  | { readonly kind: 'set'; readonly key: string }
  | { readonly kind: 'point'; readonly key: string }
  | { readonly kind: 'axisRange'; readonly from: number; readonly to: number };

export type DiagnosticFix<TDocument> = {
  readonly label: string;
  readonly apply: (document: TDocument) => TDocument;
};

/** `04 §4.3` registers every code. */
export type Diagnostic<TDocument = unknown> = {
  readonly code: string;
  readonly severity: Severity;
  readonly message: string;
  /** `['frame','intervalSets',1,'intervals',2]`. */
  readonly path: readonly (string | number)[];
  /** Dotted, for display. */
  readonly pointer: string;
  readonly target?: DiagnosticTarget;
  readonly fix?: DiagnosticFix<TDocument>;
};

/** What the pipeline returns: the document it could build, and everything wrong with it. */
export type ValidationResult<TDocument> = {
  readonly document: TDocument;
  readonly diagnostics: readonly Diagnostic<TDocument>[];
};
