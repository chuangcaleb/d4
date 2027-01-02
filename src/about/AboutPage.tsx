// Rendered to HTML by the build, so effects and event handlers here never run. See main.ts.
import { highlightText } from "prism-react-editor/prism";
import "prism-react-editor/prism/languages/toml";
import { Button, PrimaryLink } from "../design-system/button/Button";
import { ScrollRegion } from "../design-system/ScrollRegion";
import "../source-editor/source-editor-theme.css";
import { readTimeline } from "../timeline/timeline";
import { TimelineDiagram } from "../timeline/diagram/TimelineDiagram";
import styles from "./AboutPage.module.css";
import httyd from "./examples/httyd.toml?raw";
import cars from "./examples/cars.toml?raw";
import starWars from "./examples/star-wars.toml?raw";
import { readme, REPOSITORY } from "./readme";
import "./variables.css";

const examples = [
  { name: "Star Wars", source: starWars },
  { name: "Cars", source: cars },
  { name: "HTTYD", source: httyd },
];

export function AboutPage() {
  return (
    <div className={styles.about}>
      <main>
        <header className={styles.hero}>
          <h1>
            <TitleWithBoldDs>{readme.title}</TitleWithBoldDs>
          </h1>
          <p dangerouslySetInnerHTML={{ __html: readme.subtitle }} />
          <Actions />
        </header>
        <Examples />
        <div className={styles.sheet}>
          <div className={styles.readme} dangerouslySetInnerHTML={{ __html: readme.body }} />
          <Actions />
        </div>
      </main>
      <footer className={styles.footer}>
        <span>
          Made by <a href="https://chuangcaleb.com">chuangcaleb.com</a>
        </span>
        <a href={REPOSITORY}>Source code</a>
      </footer>
    </div>
  );
}

function TitleWithBoldDs({ children }: { children: string }) {
  return children
    .split(/\b(d)/)
    .map((part, index) => (part === "d" ? <b key={index}>{part}</b> : part));
}

function Actions() {
  return (
    <div className={styles.actions}>
      <PrimaryLink href="/">Start writing</PrimaryLink>
    </div>
  );
}

function Examples() {
  return (
    <section aria-label="Examples" className={styles.examples}>
      <div className={styles.picker}>
        {examples.map(({ name }, index) => (
          <Button key={name} aria-current={index === 0} aria-controls={exampleId(index)}>
            {name}
          </Button>
        ))}
      </div>
      <div className={styles.stack}>
        {examples.map(({ name, source }, index) => (
          <div key={name} id={exampleId(index)} className={styles.example} hidden={index > 0}>
            <ScrollRegion label={`${name} source`} className={styles.source}>
              <pre dangerouslySetInnerHTML={{ __html: highlightText(source.trimEnd(), "toml") }} />
            </ScrollRegion>
            <ScrollRegion label={`${name} diagram`} className={styles.diagram}>
              <TimelineDiagram timeline={readTimeline(source)} hasCredit={false} />
            </ScrollRegion>
          </div>
        ))}
      </div>
    </section>
  );
}

const exampleId = (index: number) => `example-${index}`;
