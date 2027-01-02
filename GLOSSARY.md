# d4

Plaintext authoring and rendering of narrative structure diagrams.

## Language

**Timeline**:
A diagram that places a story's structure along one axis, from beginning (0) to end (1).

**Shape**:
The structure of a diagram, independent of any particular story. A **Timeline**'s shape is a set of **Lanes**.
_Avoid_: Frame, framework, template

**Preset**:
A named, ready-made **Shape** that a **Source** refers to instead of defining its own.
_Avoid_: Template, built-in shape

**Lane**:
A named group of **Entries** within a **Shape**. Every lane holds either **Intervals** or **Points**, never both.
_Avoid_: Track, row, interval set

**Entry**:
One named slot in a **Lane**: an **Interval** or a **Point**.
_Avoid_: Slot, item, beat

**Interval**:
An **Entry** that spans part of the **Timeline**, from its own start to the start of the next interval in its **Lane**, or to the end of the timeline.
_Avoid_: Segment, stage, range

**Point**:
An **Entry** at a single **Position**, which no other point in its **Lane** shares.
_Avoid_: Moment, marker, event

**Label**:
The name shown to readers for a **Lane** or **Entry**.
_Avoid_: Title, name

**Collapsed**:
Describes an **Entry** whose text is shortened to fit its space. An **Expanded** entry shows all of its text.
_Avoid_: Cut, truncated

**Position**:
A place on the **Timeline** between 0 and 1, given either as a number or as a **Relative Position**.

**Relative Position**:
A **Position** given as the exact start, center or end of an **Interval**.
_Avoid_: Before, after, symbolic position

**Reference**:
The `lane.entry` name by which **Data** or a **Relative Position** names an **Entry**.
_Avoid_: Path, ID, link

**Data**:
One story's text for the **Entries** of a **Shape**. It is unordered, and an entry may be omitted.
_Avoid_: Content, body

**Template**:
A ready-made timeline file that an author copies as a starting point.
_Avoid_: Example, preset

**Diagram**:
The picture that the **Web Editor** draws from a **Source**.
_Avoid_: Render, preview, output

**Export**:
A file of the **Diagram** for use outside the **Web Editor**.
_Avoid_: Render, download, output

**Web Editor**:
The browser application where an author writes a **Timeline**'s **Source** and sees its **Diagram**.
_Avoid_: Web app, web interface

**Source**:
The text of a timeline file, as the author writes it.
_Avoid_: Editor, code, input

**Error**:
A reason the **Source** is not a valid **Timeline**, with its location in the source when known.
_Avoid_: Problem, warning, issue

**Pane**:
An area of the **Web Editor** that shows one thing, such as the **Source** or the **Diagram**.
_Avoid_: Panel, section

**View**:
A named choice of which **Panes** show, such as Side by side. A view of one **Pane** takes that pane's name.
_Avoid_: Mode, layout, tab

**About Page**:
The page that introduces d4 to visitors. A first visit opens it before the **Web Editor**, and authors can return to it.
_Avoid_: Landing page, home page, splash screen
