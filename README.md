# ATLAS Academy — Alpha 01

A local-first Russian-language personal academy PWA. Public source and original teaching materials only; no personal student records are published. Static site, no account, tracking, server database, API keys or external JS dependencies.

## Implemented
- 6 subjects, 6 short diagnostic assessments, 18 real introductory lessons, 120 automatically keyed questions and 18 written assignments. The remaining subject roadmaps are planned, not complete courses.
- Dashboard with next step, weekly schedule (25-minute blocks), course view, automatic numeric/multiple-choice grading with feedback after submission, persistent drafts, notes, written homework, gradebook and a simple review queue.
- Import new courses or append lessons to existing courses in versioned JSON format; conflicts rejected rather than overwriting old grade keys. Export full backup and student report; restore validates courses and recalculates scores. Backup replaces local data only after confirmation.
- Installable responsive PWA manifest and offline shell. Initial launch requires network; after caching, lesson/quiz features can run offline. Browser can evict storage; keep backups. Data does not sync across devices.
- Python lessons teach syntax, code reading and writing; this alpha does not execute arbitrary Python, auto-grade open work, certify CEFR, simulate official timed CT, or contain the complete admission syllabus.

## Run and test
`npm test` (Node 20+), `python3 -m http.server 8080`. Use localhost for service workers. The deployment uses GitHub Pages (HTTPS). On Android Chrome choose Install app / Add to home screen; desktop supported browsers offer install from the address bar. No APK signing.

## Curriculum
Original explanations and exercises, not copied from copyrighted textbooks. Reference orientation: Belarus national education portal https://adu.by/ and school texts https://e-padruchnik.adu.by/; entrance-exam specifications https://rikc.by/ (year and applicant category must be confirmed); Python Tutorial https://docs.python.org/3/tutorial/; Council of Europe CEFR global scale https://www.coe.int/en/web/common-European-framework-reference-languages/table-1-cefr-3.3-common-reference-levels-global-scale. This is a preliminary topic map, not a fully verified crosswalk to the 2027 exam specifications. Short diagnostics are not placement certificates or predicted CT scores.

## Course schema
`courses.json` is a complete example: format atlas-courses, version 1, array of courses, each with a unique id, title, track, minutes, color, roadmap, diagnostic questions, lessons. Lesson includes id, title, theory, example, minutes, questions and homework. Question type choice uses zero-based answer index; number uses a finite numeric answer. Explanations appear after submission. Course imports are inert JSON, never executable code or HTML. Existing lesson and question IDs are immutable; additive course packs can extend them. Reports include question keys and written task prompts for manual review. All records remain in browser localStorage.

## Roadmap
Expand admission curriculum in full, calibrate diagnostics with official specifications, add independent question variants and timed mocks, add speech/audio and vocabulary practice, sandboxed Python runtime and tests, teacher feedback import, accessibility and real-device testing. Public repository contains no user progress or private manuscripts.

## Alpha 02 — mastery progression
Existing 18 lessons now have 144 additional questions in separate control and 24-hour retention banks (264 total keyed questions including diagnostics and practice). Within each subject, diagnostics are mandatory, every practice/control/retention answer must be correct, homework must be saved, and the previous lesson's automatic stages must pass before the next lesson opens. An unsuccessful control requires a fresh practice attempt; an unsuccessful retention test requires another 24-hour wait. Retakes reuse the same bank, so this is not proof of independent mastery. The clock is local. Teacher review is required for full closure; pending reviews allow self-directed progress, but a revision request blocks later lessons until accepted. Changing an accepted written answer invalidates that acceptance. This is a learning aid, not a secure exam or official certification. Full subject coverage and official admissions alignment remain incomplete.
Teacher review format: {"format":"atlas-teacher-review","version":1,"reviews":[{"course":"math","lesson":"math-1","response":"exact submitted text","status":"accepted","feedback":"..."}]}. Status can be "revise". Import from Service. Review is tied to exact response, not a signature. Reports and backups remain private and contain stage history, written work and review records. Legacy practice attempts are preserved, not reclassified as passed controls.

## Alpha 03 — first expanded textbook chapters and 2/2 schedule
Six expanded first chapters (one per subject): 26 explanatory sections, 24 worked examples, typical mistakes, oral recall prompts, and hints in practice only. Interactive fraction, unit conversion and binary demonstrations. Remaining 12 lessons retain their shorter initial explanations and are labeled as such. Expanded material lives in a separate offline textbook.json, so existing lesson IDs and grading keys are unchanged. No Python execution yet.

The default schedule is a repeating two-days-off/two-days-work cycle, configured by the first of two days off in Service. The default 150 minutes per day off averages 525 minutes per week. The two study days cover all six subjects, with English and CS on both. No compulsory plan is shown on work days or before the anchor is selected. Weekly mode remains available. Calendar dates are local, recurrence uses calendar-day arithmetic across DST. Delayed mastery tests remain available after the minimum 24 hours; they can be taken on the next day off. Schedule minutes are planned, not measured study time. New schedule fields are included in backups. UI and offline behavior on actual Pixel still require testing.
