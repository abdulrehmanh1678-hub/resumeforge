# ResumeForge

[![CI](https://github.com/abdulrehmanh1678-hub/resumeforge/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulrehmanh1678-hub/resumeforge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**A free, private resume builder that runs entirely in your browser.** Type on the left, watch the resume update on the right, check it against a job ad, and download a clean PDF that applicant tracking systems (ATS) can read.

No sign-up, no server, no tracking. Your resume is saved in your own browser and never uploaded.

**[Open the live app →](https://abdulrehmanh1678-hub.github.io/resumeforge/)**

![The three ResumeForge templates: Classic, Modern and Compact](docs/templates.png)

## Features

- **Live preview** of a real A4 or US Letter page, with dashed lines where printed pages break and a page count.
- **Three ATS-friendly templates**: Classic (serif), Modern (accent colour) and Compact (fits more on one page). All keep a single column in reading order, with real text and standard headings, so parsers read them correctly.
- **Download as PDF** through the browser's print dialog, with the paper size and margins set for you and the file named after you.
- **Resume check**: a score out of 100 and specific suggestions, such as bullets that don't start with an action verb, bullets with no numbers, weak phrases like "responsible for", first-person pronouns, dates in the wrong order, a missing email or a resume that is too long.
- **Job match**: paste a job description to see which of its key terms your resume already covers and which are missing. It understands terms like `C++`, `C#`, `Node.js` and `CI/CD`, and won't count "Java" as found inside "JavaScript".
- **JSON Resume compatible**: import and export the open [JSON Resume](https://jsonresume.org/schema) format, so your data is never locked in. Older JSON Resume field names are accepted too.
- **Plain text and Markdown export**: copy the resume as plain text for application forms, or download Markdown for a GitHub profile or personal site.
- **Autosave, undo and redo**: every change is saved in your browser. Typing is grouped into sensible undo steps, and removed entries can be brought back from the notification.
- **Reorder and hide sections**, and reorder entries within a section.
- **Works offline** as an installable web app, after the first visit.
- **Accessible**: every field is labelled, hints are linked to their fields, buttons say which entry they act on, focus moves sensibly after adding or moving entries, and it works with the keyboard alone. Dark mode follows your system.
- **Responsive**: three panes on wide screens, two on tablets, and Edit / Preview / Check tabs on phones.

## Templates

| Classic | Modern | Compact |
| --- | --- | --- |
| ![Classic template](docs/template-classic.png) | ![Modern template](docs/template-modern.png) | ![Compact template](docs/template-compact.png) |

The example resume belongs to a made-up person. You can load it any time from **More → Load example resume**, or start from [examples/sample-resume.json](examples/sample-resume.json).

## How the resume check works

The check is a set of plain, explainable rules, not a black box. Each rule is weighted (high, medium or low) and gives full marks for a pass, half for a suggestion and none for a fix. For example:

| Check | What it looks for |
| --- | --- |
| Contact details | A name, a valid email address and a phone number |
| Action verbs | At least 60% of bullets start with a verb such as *Built*, *Led* or *Reduced* |
| Measurable results | At least 30% of bullets contain a number, %, or currency |
| Bullet length | No bullet over 200 characters |
| Filler | Phrases like "responsible for", "worked on" or "helped with" |
| Voice | "I", "me" and "my", which resumes usually leave out |
| Dates | No entry that ends before it starts |
| Skills | At least 5 skills listed |
| Length | Between about 150 and 900 words |

The job match picks the 25 most frequent meaningful terms in the job ad (common words and generic job-ad words like "experience" or "team" are ignored) and looks for each as a whole word in your resume.

## Run it locally

There is no build step. Any static file server works:

```bash
git clone https://github.com/abdulrehmanh1678-hub/resumeforge.git
cd resumeforge
python3 -m http.server 8080
# open http://localhost:8080
```

To run the tests you need Node.js 22.22 or newer:

```bash
npm ci
npm test          # 83 unit, interface and accessibility tests
npm run lint      # ESLint
npm run coverage  # coverage report
```

## Project structure

```text
index.html          App shell and layout
css/app.css         Editor interface, responsive layout, dark mode, print rules
css/resume.css      Resume page and the three templates
js/model.js         JSON Resume data model, validation and settings
js/render.js        Resume to HTML, plain text and Markdown
js/ats.js           Resume check and job description matching
js/editor.js        Builds the editing form from the data
js/app.js           Wires it together: events, autosave, undo, import, export, print
js/format.js        Dates, links, escaping and text helpers
js/path.js          Immutable updates by path, e.g. "work.0.highlights"
js/history.js       Undo and redo
js/store.js         localStorage persistence
js/io.js            JSON import and export
sw.js               Offline cache
tests/              node:test suites, using jsdom for the interface
```

### Design notes

- **One source of truth.** Every form control carries a `data-path` into the resume. One input listener updates the data immutably, and the preview re-renders from the data on the next animation frame. The form itself is only rebuilt when entries are added, removed or moved, so typing never loses focus.
- **Safe by default.** All user text is HTML-escaped before rendering, only `http(s)`, `mailto:` and `tel:` links are produced, imported files are validated and size-capped, and the page sets a strict Content Security Policy with no inline scripts or styles.
- **Testable without a browser.** The app takes its `document`, `window` and storage as arguments, so the full interface runs under jsdom in the test suite.

## Deploy your own copy

Fork the repository, then in **Settings → Pages** set the source to **GitHub Actions**. The CI workflow tests every push and deploys the site from `main`.

## Contributing

Issues and pull requests are welcome. Please run `npm test` and `npm run lint` before opening a pull request, and add a test for any change in behaviour. If you add a file under `js/` or `css/`, also add it to the list in `sw.js`; `npm run check` will remind you.

## License

[MIT](LICENSE)
