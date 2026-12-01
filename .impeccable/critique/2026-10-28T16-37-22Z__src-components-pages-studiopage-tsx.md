---
target: Studio page
total_score: 24
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:/home/charan/projects/stargazer/src/components/pages/StudioPage.tsx"
target_fingerprint: "sha256:2959b3f9cfb5ad014846a193c4d417fdb98e58ab53a50724663c02bbea9b3ca5"
target_path: /home/charan/projects/stargazer/src/components/pages/StudioPage.tsx
timestamp: 2026-10-28T16-37-22Z
slug: src-components-pages-studiopage-tsx
closed: true
---
# Studio page critique

**Method:** dual-agent review (design review: `/root/studio_design_review`; detector review: `/root/studio_detector_review`). Target: `StudioPage.tsx`, Operate mode.

**Design specificity:** Moderately product-specific. The live 16:9 preview, replay control, repository fetch flow, output settings, and template browser make the page feel tied to Stargazer. The surrounding form and pill controls are more generic. The strongest identity comes from the templates themselves.

## Design health

| Heuristic | Score | Finding |
|---|---:|---|
| Visibility of system status | 2/4 | Loading and export progress appear, but completion feedback is not apparent. |
| Match with real-world language | 3/4 | Most labels are clear; “PAT” assumes GitHub familiarity. |
| User control and freedom | 2/4 | Settings are reversible, but there’s no visible way to cancel a long export. |
| Consistency and standards | 3/4 | Shared controls are consistent; responsive download is duplicated in the DOM and needs checking at each breakpoint. |
| Error prevention | 2/4 | Required fields and repository validation help, but input guidance is sparse and PNG availability is only explained by a hover title. |
| Recognition rather than recall | 3/4 | Current settings and template preview are visible; sample data and token handling aren’t clearly explained. |
| Flexibility and efficiency | 2/4 | Defaults and template URLs help, but there are no visible shortcuts. |
| Aesthetic and minimalist design | 3/4 | The page is restrained, though the template gallery adds another large decision surface after the main task. |
| Error recovery | 2/4 | Fetch errors are inline; export errors may expose raw exception text. |
| Help and documentation | 2/4 | A token-generation link exists, but privacy and sample-data context are missing nearby. |
| **Total** | **24/40** | **Acceptable; improve first-use clarity, trust, and responsive behavior.** |

## Cognitive load

Moderate, with two checklist failures. The repository/PAT fields and output settings are grouped, but five choices—repository, token, theme, sort order, and format—are visible together, followed by seven alternative templates. The page keeps the active preview and settings visible, which helps users understand the result.

## Emotional journey

The sample preview gives a quick sense of the output. The required PAT is the main trust dip because its purpose and handling aren’t explained beside the field. Long exports can also feel uncertain without progress that reflects actual work and a clear completion state.

## What’s working

- The preview and primary download action are closely paired.
- Theme, stargazer order, and format controls are grouped, with their selected values visible.
- Loading, disabled, and inline error states are represented.

## Priority issues

1. **P1 — Explain PAT handling beside the field.** “GitHub PAT” and a help link don’t say why it’s needed or reassure users about its handling. Add a concise, accurate client-side privacy note.
2. **P1 — Identify the initial preview as sample data.** The page shows `initialSampleData` before a real fetch, but this component doesn’t label it. Users could mistake it for live repository data.
3. **P2 — Fix the Studio breakpoint mismatch.** The layout switches to columns at `xl` (1200px), while the design standard calls for `lg` (1024px). On 1024–1199px screens, the desktop layout and download placement are delayed.
4. **P2 — Improve field accessibility and guidance.** The Repository and PAT labels aren’t programmatically connected to their inputs. Add IDs and `htmlFor`; show the expected `owner/repo` format.
5. **P2 — Make the template gallery feel secondary and export errors actionable.** Seven alternatives follow the main workflow, while export failures may show raw exception text. Clarify the gallery’s role and give users a plain recovery step for common failures.

## Source-based layout and typography findings

The task order is title → preview → repository/PAT → theme/order/format → download → other templates. `max-w-6xl` and the 16:9 preview match the design standard, but the `xl` breakpoint conflicts with its `lg` workspace rule. UI typography uses Montserrat/Quicksand; labels are mostly 14px and helper/error copy 12px. The compact hierarchy fits the product, though helper text may be hard to scan on narrow screens. No current Studio screenshot fixture was found, so these are source-based findings, not claims from a live render.

## Detector evidence

The full, layout, and type scans all returned zero findings. Manual source review caught the unassociated labels and breakpoint mismatch that the detector missed. No browser inspection or overlay was available: there’s no browser MCP tool, and `agent-browser` could not start because its installed binary requires changing permissions on a read-only global path; a `/tmp` copy lacked its skills directory. No rendered mobile state was verified.

## Persona red flags

- **Jordan:** May not know why a PAT is needed or whether the preview is live data.
- **Sam:** The Repository and PAT labels aren’t associated with their inputs; verify Tabs keyboard behavior.
- **Alex:** There is no visible way to cancel an export or switch templates quickly beyond the gallery.

## Minor observations

The replay button has an accessible name. Template choice and output controls remain visible alongside the active preview. Privacy-first client-side behavior is documented elsewhere in the product.

## Provocative questions

- Should a new visitor be able to explore a clearly labeled sample before being asked for a GitHub PAT?
- What would make the credential step feel as safe and understandable as the preview feels immediate?
- Does the template gallery help users choose, or interrupt the task after they already have a working preview?
