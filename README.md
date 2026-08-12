# Miami Transfer Articulation Tool

Modern web application for Miami University students transferring from Ohio community colleges. Built with Next.js (App Router, TypeScript), Tailwind CSS, and Shadcn UI.

Supports three BSET concentrations. Each community college can have a separate articulation pathway per concentration.

---

### Concentrations

1. Electromechanical and Automation Engineering Technology
2. Electrical, Computer, and Robotics Engineering Technology
3. Mechanical and Industrial Engineering Technology

### Data folder layout

`data/` is the **source of truth** for articulation agreements. The app reads the generated JSON only; maintainers do not upload documents through the UI.

```
data/
  electromechanical-and-automation/
    Cincinnati State Technical and Community College.docx
    Columbus State Community College.docx
    ...
  electrical-computer-and-robotics/
    <college>.docx
  mechanical-and-industrial/
    <college>.docx
```

### Updating articulation data

1. Place each college’s `.docx` in the matching concentration folder under `data/`.
2. Install Python dependencies: `pip install -r scripts/requirements.txt`
3. Regenerate JSON: `npm run parse` (runs `scripts/parse_docx.py` → `public/data/articulation_data.json`)
4. Commit the updated JSON (and `data/` if agreements are versioned in-repo)

The parser preserves Miami credit hours when marked as `(n)`, emits warnings for missing catalog years, empty tables, duplicate college IDs, and exits non-zero when no colleges are parsed.

### Key Data Insights & Rules
1. **Document Structure**:
   - Each Word (`.docx`) file contains two primary tables:
     - **Table 1: Foundation Requirements**
     - **Table 2: Engineering Technology Core Courses**
   - Column 0: **Required Course from Miami**
   - Column 1: **Acceptable Community College Transfer Credit**

2. **Parsing & Equivalency Logic**:
   - Course codes support 3-digit (Miami) and 4-digit (many Ohio CC) numbers.
   - Miami courses ≥ 300, or cells marked `"Take from Miami"`, are **Miami Only**.
   - Multiple / OR options are preserved as selectable alternatives (`ccCourse.options`, Miami `alternatives`).
   - Credit hours from `(n)` markers are stored on requirements for audit totals.

---

### Getting Started

```bash
npm install
pip install -r scripts/requirements.txt
npm run parse
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Deploy to GitHub Pages

The app builds as a **static site** (`output: "export"`) and deploys with GitHub Actions (`.github/workflows/deploy-pages.yml`).

1. Create a GitHub repository and push this project (`main` or `master`).
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push (or run the **Deploy to GitHub Pages** workflow manually under **Actions**).
4. Site URL (project pages): `https://<your-username>.github.io/<repo-name>/`

Local static build preview:

```bash
npm run build
npx serve out
```

`basePath` is set automatically to `/<repo-name>` in GitHub Actions. For a user site (`*.github.io` repo), leave the path empty (create Actions variable `BASE_PATH` with an empty value if needed).

### UI Flow

1. **Pathway Selection** — choose concentration, then community college
2. **Course Selection** — check off completed mapped courses (Foundation / Core)
3. **Degree Completion Report** — completed, can finish at CC, or must complete at Miami

Pathway, completed courses, and step resume from `localStorage`. Optional shareable URLs use `?concentration=&college=&courses=` query params.
