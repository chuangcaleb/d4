# ADR-0021 — No Vite+

**Decision.** Plain Vite.

**Rejected because** Vite+ is a toolchain, not a framework: it answers none of the
questions this project had, and there is no monorepo here to orchestrate. It also
introduces a commercial licence into a stack with none. If build or lint speed becomes
a real complaint, `rolldown-vite` and `oxlint` are individually adoptable and free.

*Re-check licensing and stability before revisiting — this moved quickly.*
