# Day Planner HCI experiment

## Introduction

This project is a within-subject human-computer interaction study of three versions of the same Day Planner web application: a **fixed** dashboard, a **customizable** dashboard, and an **adaptive** dashboard. The research question is whether changing the dashboard's widget-selection approach affects how quickly a person can use the planner to finish common scheduling tasks. Each participant uses all three versions, so every person serves as their own comparison rather than being assigned to only one interface.

**Main hypothesis (H1):** Participants will complete tasks faster with the adaptive interface than with both the fixed and customizable interfaces. The primary outcome is task completion time. Task success, errors, one overall post-study System Usability Scale (SUS) score, and the participant's final preference ranking are secondary outcomes; the app does not assign grades.

The experiment has a **3 × 2 repeated-measures design**: interface (Fixed, Customizable, Adaptive) by task complexity (Simple, Complex). Every participant is intended to complete both task types in every interface, for six timed tasks total. The six possible interface sequences are counterbalanced. Task sets are mapped across interfaces and sequence positions to reduce the chance that one interface always receives the easiest wording. The current build supports **12 participants**; see the sample-size limitation in the analysis section before recruiting.

The repository contains two connected parts: the technical system that presents the study and stores/export records, and the participant procedure that applies the same warm-up, introduction, tasks, questionnaire, and ranking process to each participant.

## Technical side

### Technologies and data flow

- **React 19** renders the planner, study screens, and System Usability Scale (SUS) questionnaire.
- **Vite 7** serves the development app and builds the production frontend.
- **Node.js** runs the local HTTP API, validates and writes records, and rebuilds the CSV exports.
- **CSV files** in `data/` are the persistent study records and analysis exports. The app also caches records in browser `localStorage` and retries uploads if the server is temporarily unavailable.
- **Node's built-in test runner** (`node --test`) tests the storage/API behavior. There is no statistical-analysis package or analysis script in this repository; the analysis plan below describes how to analyze the exported data.

```mermaid
flowchart TD
    Browser["Participant browser<br/>React app + localStorage retry queue"] -->|"JSON API requests"| API["Node.js HTTP API"]
    API --> Validate["Validate, deduplicate, serialize writes"]
    Validate --> Raw["Raw CSV records<br/>tasks, SUS, events, participants"]
    Raw --> Derived["Rebuild derived exports<br/>wide, per-interface summaries"]
    Derived --> Files["data/*.csv and data/participants/*.csv"]
    Files --> Download["Admin export screen / CSV downloads"]
    Download --> Analysis["Jamovi or another statistics tool"]
```

### How the three interfaces differ in code

The interfaces share the same planner, task data, and task interactions. Their dashboard widget selection is the experimental difference:

- **Fixed (F)** always receives Calendar and Statistics. The dashboard component passes a fixed array for F rather than using the participant's widget selection ([`src/main.jsx`, dashboard props](./src/main.jsx#L1161)); `finishAdaptation` also assigns those same two widgets to F ([`src/main.jsx`, selection logic](./src/main.jsx#L841)).

  ```jsx
  widgets={variant==='F'?['calendar','statistics']:widgets}
  ```

- **Customizable (C)** offers four widgets and lets the participant pick exactly two. The checkbox handler blocks a third choice, and the confirmation button stays disabled unless exactly two are selected ([`src/main.jsx`, C selection screen](./src/main.jsx#L155)).

  ```jsx
  if(e.target.checked && customChoice.length<2) setCustomChoice([...customChoice,id]);
  // Confirmation is enabled only when customChoice.length === 2.
  ```

- **Adaptive (A)** counts visits to the four views during the introduction and selects the two with the largest counts. The counts are updated only while A's introduction is active ([`src/main.jsx`, visit counting](./src/main.jsx#L814)); the selection is made in [`src/main.jsx`, adaptive selection](./src/main.jsx#L841).

  ```jsx
  const sorted=[...order].sort((a,b)=>counts[b]-counts[a]);
  selectedWidgets=sorted.slice(0,2).map(x=>x[0]);
  ```

  This is a narrow, rule-based adaptation: it uses view-opening counts, not demographics, task performance, or a learned profile. There is also a study-design caveat: because the tour prescribes which views to visit, the visit counts may be similar for everyone unless participants explore extra views. Confirm that this operational definition is sufficient for the study's meaning of “adaptive” before collecting participant data.

### Running the application

From the project directory:

```bash
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The command starts both the frontend and local CSV API. Keep the server running during the study. For data shared between participants, all study devices must use the same host running this server; separate local servers create separate datasets.

Build and run the production version with:

```bash
npm run build
npm start
```

Run the API/storage tests with `npm test`.

### CSV files and example analysis data

The **Voditeljski izvoz podataka** screen links to the server's CSV exports. Files update as records arrive; incomplete participants are not filled with invented measurements.

| File | Contents |
| --- | --- |
| `zadaci_long.csv` | Raw task measurements; at most 72 rows (12 participants × 3 interfaces × 2 task complexities). One row is one task attempt. |
| `zadaci_po_sucelju.csv` | Per-participant/per-interface summary with simple and complex task metrics in separate columns. |
| `sus_odgovori.csv` | One overall SUS response per participant under the `ALL` interface code, including all 10 answers and the calculated score. Legacy interface-specific SUS records remain exportable if present. |
| `sus_prosjek_sudionika.csv` | Legacy per-interface SUS columns plus `sus_overall`, the one overall score used by the current protocol. |
| `sudionici_wide.csv` | One analysis-ready wide row per assigned participant, suitable for Jamovi or similar tools. |
| `participants/P01.csv` … `participants/P12.csv` | Individual participant wide-format exports. |
| `dogadaji.csv` | Timestamped interaction events, including actions and recorded errors. |
| `sudionici.csv`, `dodjele.csv`, `rangiranja.csv` | Participant details, counterbalancing assignment, and final interface ranking/comment. |

Example `zadaci_long.csv` rows (illustrative values only; not study data):

```csv
pid,place,order,position,sucelje,set,slozenost,start,kraj,vrijeme_s,klikovi,pogreske,uspjeh,isteklo,odgovor,tocan_odgovor,widgeti,valjano,napomena
P01,1,FCA,1,F,1,J,2027-01-11T09:00:00Z,2027-01-11T09:00:12Z,12.400,4,0,1,0,,,calendar+statistics,1,
P01,1,FCA,1,F,1,S,2027-01-11T09:01:00Z,2027-01-11T09:02:21Z,81.200,9,1,1,0,5,5,calendar+statistics,1,
P01,1,FCA,2,C,2,J,2027-01-11T09:05:00Z,2027-01-11T09:05:10Z,10.100,3,0,1,0,,,calendar+priority,1,
```

The raw overall SUS record has one `ALL` row per participant (also illustrative):

```csv
participant,variant,set,position,place,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10,susScore,completedAt
P01,ALL,,,1,3,3,3,3,3,3,3,3,3,3,50,2027-01-11T09:10:00Z
```

For repeated-measures analyses, `sudionici_wide.csv` has one participant per row. These selected columns demonstrate its shape; the actual export also includes demographics, ranking, widget selection, validity, and task-position fields. This is a fabricated example, not collected data:

```csv
pid,redoslijed,t_F_J,t_F_S,t_C_J,t_C_S,t_A_J,t_A_S,lnt_F_J,lnt_F_S,sus_overall
P01,FCA,12.4,81.2,10.1,74.6,8.8,62.3,2.518,4.397,72.5
```

Column codes:

- `F`, `C`, `A` mean fixed, customizable, and adaptive; `J` and `S` mean simple and complex task.
- `t_<UI>_<task>` is completion time in seconds; `lnt_<UI>_<task>` is its natural logarithm.
- `klik_`, `pog_`, and `usp_` are click count, error count, and success (`1` yes, `0` no).
- `redoslijed` records the interface order. `lnt_poz1` through `lnt_poz3` summarize logged completion time at each sequence position.
- `sus_overall` is the overall SUS score collected after all six tasks. It is not a per-interface usability score.

Use the server-produced `sudionici_wide.csv` for participant-level models or `zadaci_long.csv` for task-level models. Keep incomplete/missing cells empty; do not treat them as zero. The separate `PROBNO_sudionici_wide_12.csv` download is fabricated practice data and must never be merged with study data.

## Experimental side

### What a participant will do

Participants use a code from `P01` to `P12` and provide informed consent. They enter age and limited planner-use demographics; names are not requested. An untimed guided warm-up asks them to add, edit, and delete a practice task. Before each interface, an eight-step tour introduces the relevant views.

Each participant then sees all three interfaces in an assigned, counterbalanced order:

- **Fixed (F):** a preset dashboard with the Calendar and Statistics widgets.
- **Customizable (C):** the participant selects exactly two of Calendar, High Priority, Deadlines, and Statistics.
- **Adaptive (A):** the app uses which views the participant visited during its introduction to choose the two most-visited widgets.

In each interface, the participant completes the same task types: a simple task (up to 30 seconds) and a complex task (up to 180 seconds). The complex task requires finding and moving a high-priority task, adding a new task with specified attributes, and entering the weekly completed-task count. Task content is mapped across interface order to reduce task-set/order confounding. After all six timed tasks, the participant completes **one overall SUS questionnaire** (10 items, each answered from 1 to 5), then ranks the three interfaces and may leave a comment.

The task timers and interaction logs are for measurement, not a speed contest. The study has no individual performance grades. A participant can stop at any time; the session code allows the facilitator to resume an interrupted session.

```mermaid
flowchart TD
    Start["Consent + participant code"] --> Profile["Demographics"]
    Profile --> Warmup["Untimed practice<br/>add, edit, delete"]
    Warmup --> Order["Assigned balanced order<br/>one of six interface sequences"]
    Order --> Tour1["8-step introduction"]
    Tour1 --> UI1["Interface 1: Fixed, Customizable, or Adaptive"]
    UI1 --> Simple1["Simple task<br/>30-second limit"]
    Simple1 --> Complex1["Complex task<br/>180-second limit"]
    Complex1 --> Tour2["8-step introduction"]
    Tour2 --> UI2["Interface 2"]
    UI2 --> Simple2["Simple task<br/>30-second limit"]
    Simple2 --> Complex2["Complex task<br/>180-second limit"]
    Complex2 --> Tour3["8-step introduction"]
    Tour3 --> UI3["Interface 3"]
    UI3 --> Simple3["Simple task<br/>30-second limit"]
    Simple3 --> Complex3["Complex task<br/>180-second limit"]
    Complex3 --> SUS["One overall 10-item SUS"]
    SUS --> Rank["Rank interfaces + optional comment"]
    Rank --> Complete["Participant session complete"]
```

The 12 assignment slots cover all six possible interface sequences twice. Slots are allocated in a shuffled order; the app maps task sets across interfaces and sequence positions. The design is within-subjects: each participant experiences every interface, so comparisons are paired rather than comparisons of unrelated groups.

### Statistical analysis in Jamovi

The course analysis plan specifies a **3 × 2 repeated-measures ANOVA** on log-transformed task time. This is the main inferential analysis for H1.

#### Why this model

There are two within-participant factors: **Interface** (F, C, A; three levels) and **Complexity** (J, S; two levels). Every participant contributes one time measurement to each of the six cells. The observations are therefore related within each participant; treating the six cells as independent groups would discard the paired design.

The 3 × 2 factorial model tests three distinct questions:

1. **Interface main effect:** do completion times differ among F, C, and A when averaged across task complexity?
2. **Complexity main effect:** do simple and complex tasks take different amounts of time overall?
3. **Interface × Complexity interaction:** does the relative speed of the interfaces change between simple and complex tasks?

A t-test can compare only two means at a time and does not provide the three-interface omnibus test. Two separate one-way analyses (one per task complexity) also fail to test the interaction directly and multiply tests. The factorial repeated-measures ANOVA answers all three questions while accounting for the fact that the same participants completed each condition.

#### Prepare the CSV

Use the server-produced **`sudionici_wide.csv`**, not the fabricated `PROBNO_...` file. It has one row per participant, so the participant—not each of their six cells—is the independent sampling unit. In Jamovi, set `pid` to an ID/nominal variable and use these six numeric outcome columns:

| Interface | Simple (J) | Complex (S) |
| --- | --- | --- |
| Fixed (F) | `lnt_F_J` | `lnt_F_S` |
| Customizable (C) | `lnt_C_J` | `lnt_C_S` |
| Adaptive (A) | `lnt_A_J` | `lnt_A_S` |

These are natural logarithms of `vrijeme_s`; the app creates them with `Math.log(time)` ([`server.js`, wide export calculation](./server.js#L185)). Log transformation is appropriate because times are positive and commonly right-skewed, and simple and complex task durations can differ greatly in scale. Logging compresses long times and makes multiplicative differences easier to model. A difference between two log means can be exponentiated to give a time ratio; for example, `exp(A − F) < 1` means the adaptive interface has a lower geometric-mean time than fixed.

**Timeout and missing-data rule:** the app records a timed-out task at its time limit and sets `isteklo = 1`; that value is a cap, not an observed successful completion time. The wide export also has `usp_<UI>_<task>` success flags. For the requested ANOVA on completion time, include only participants with valid records and `usp_F_J`, `usp_F_S`, `usp_C_J`, `usp_C_S`, `usp_A_J`, and `usp_A_S` all equal to `1`. Report how many participants remain. Do not enter blanks or failures as zero, and do not describe a timeout-limit value as a completed task time. Report failure/timeout counts separately. If this leaves too few complete participants, the requested ANOVA cannot use the intended full repeated-measures sample; report that limitation rather than silently filling cells.

#### Run and interpret the repeated-measures ANOVA

In Jamovi, select **Analyses → ANOVA → Repeated Measures ANOVA**. Add within-subject factors `Interface` with levels `Fixed`, `Customizable`, `Adaptive`, and `Complexity` with levels `Simple`, `Complex`. Map the six cells to the table above. Request descriptive statistics, effect sizes, estimated marginal means, and the sphericity test/corrections.

Use **α = .05**. Check the residual Q–Q plot for substantial non-normality and inspect outliers. For effects involving the three-level `Interface` factor (including the interaction), check Mauchly's sphericity test. If sphericity is violated, report the Greenhouse–Geisser-corrected degrees of freedom and p-value; sphericity is automatic for the two-level `Complexity` effect.

The omnibus ANOVA establishes whether there is an interface difference, but H1 is directional and specifically predicts Adaptive faster than **both** alternatives. Therefore, also report the pre-planned marginal-mean contrasts `A − F` and `A − C`, averaged over complexity, with Holm-adjusted p-values and 95% confidence intervals. Negative differences favor A because the outcome is log time. If the interaction is meaningful, show the interface comparisons separately for simple and complex tasks and adjust those follow-up comparisons for multiplicity. Report the ANOVA F-statistics, corrected degrees of freedom where needed, p-values, partial η², and back-transformed time ratios. Include task success/error counts so a fast failure is not presented as a speed improvement.

#### Sample-size limitation

The current app is limited to 12 participant codes and 12 allocation slots ([`server.js`, participant-code validation](./server.js#L10); [`server.js`, counterbalancing slots](./server.js#L60)). Those slots cover the six interface orders twice, so the planned N=12 gives two participants per order. The presentation's N=30 recommendation is substantially larger; with 12, the ANOVA has low power and estimates will be imprecise. Treat results as preliminary, emphasize confidence intervals/effect sizes, and avoid strong conclusions from a non-significant result.

If recruitment permits, N=18 or N=24 would allocate three or four participants to each order, respectively; N=30 would allocate five. **This repository has not been expanded beyond 12.** Before recruiting above 12, the participant-code validation, allocation table, export assumptions, and tests must all be updated together. Merely typing `P13`–`P30` will not work.

#### SUS and final ranking

The selected participant protocol has **one overall SUS after all six tasks**. That gives one SUS score per participant, not three interface-specific SUS scores. A Friedman test cannot compare interfaces using a single overall SUS value; do not copy the same total score into F/C/A columns or treat the 10 different questionnaire items as interchangeable repeated conditions. Summarize the overall SUS descriptively (N, mean, standard deviation, median, range, and a plot).

If you want a nonparametric repeated-measures test, the **final preference ranking** does have three within-participant ordinal values (`rang_F`, `rang_C`, `rang_A`), one for each interface. A Friedman test is appropriate for comparing those ranks; if pairwise follow-ups are needed, use paired Wilcoxon signed-rank tests with Holm correction. This does not test the primary completion-time hypothesis. The repository exports the data but does not calculate these inferential statistics.

## Data handling and recovery

The server writes CSV files automatically to the ignored `data/` directory. The browser also keeps a local copy and retries failed uploads; a visible warning appears if server synchronization fails. Do not stop or reset a study session until the warning clears.

If a browser session is interrupted or its local state is cleared, enter the same participant code and choose **Nastavi prekinutu sesiju**. The app reloads saved server records and resumes at the first incomplete phase. A completed participant code cannot be started again; use the next unused code. Restarting the app does not clear server CSV files.

Back up the entire `data/` directory after data collection and keep it access-controlled. The local reset option clears browser data only; it does not erase server CSV files.
