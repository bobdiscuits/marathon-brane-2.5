# The Marathon Brane · source fidelity

**The 954 standalone Leela records can all be reproduced from the June 22, 2026 Karnemir capture in the vault.** The date comes from all 147 Mirror files. The comparison used the local capture as its authority. It did not recrawl the live site, assess changes since capture, or establish the truth of every interpretation.

## What matched

| Comparison | Result |
|---|---:|
| Public reader ZIP Markdown files identical to the current vault, website content and application input | 1,298 of 1,298 |
| Mirror entries re-extracted with matching title, URL and body in the vault index | 1,102 of 1,102 |
| Leela records with a unique matching source anchor and exact title | 954 of 954 |
| Leela bodies identical to the captured Mirror body, excluding surrounding blank lines | 112 |
| Additional bodies matching after the vault's documented display conversions | 842 |
| Unexplained Leela body differences | 0 |
| Selected starter lines matched to the corresponding Mirror lines | 12 of 12 |

The 1,056 Leela files include 102 directory pages and 954 record notes. The records comprise 68 from Marathon, 72 from Marathon 2, 98 from Infinity and 716 from Marathon 2026. The Mirror contains 140 indexed entries without body text and eight nonempty entries with no separate Leela note. Those eight are six entries from the manifest and two from the archive's About and home pages. The check does not infer missing text or native media availability.

## Application checks

Each study uses the same frozen archive. The browser test checks the UTF-8 SHA-256 of the 1,298 reader notes against the unmodified ZIP input and the 954 source slices against the recorded Mirror body digests. The Rust index uses a separate search and graph projection. Captured passages come from the original notes. The HTML reader prints the source text as text, including Markdown escapes. Neither similarity nor a shortest path is a canon check.

## Reader policy

Use the original Mirror text as the captured source. The Leela reader can replace external screenshots with placeholders, omit empty anchors and navigation links, remove specific Markdown escapes, trim edge whitespace and collapse excess empty lines. Display changes are reproducible, but they matter when calling something verbatim. Keep directory labels, introductions, editorial hypotheses and graph links distinct from quoted passages. A Trace can connect files through an index or editorial link.

Each key in `provenance.json` is a Leela record path. Its value gives the Mirror path, title line, body start and end lines, source URL, comparison status and SHA-256 of the original UTF-8 body. Line numbers start at one and include both endpoints. Split the Mirror on LF, take the indicated lines and join them with LF. Preserve escapes, spacing and nonbreaking spaces. Do not append an extra newline. Status `exact` means the raw bodies match. Status `display` means the documented reader conversions account for every difference.

## Starter evidence

| Passage | Leela lines | Mirror lines |
|---|---|---|
| [Engineering specification](https://marathon.karnemir.com/archive/marathon-1/arrival/bigger-guns-nearby#h.pd868hw1ajh1) | 53 | 96 |
| [Docking order and announcement](https://marathon.karnemir.com/archive/marathon-1/introduction#h.ma0cpifqffu4) | 27, 37 | 30, 40 |
| [Pike III's recording](https://marathon.karnemir.com/codex/world/cryo-archive/collectibles#h.yu7xgz9pjhoy) | 22, 44, 52, 92, 112 | 3650, 3672, 3680, 3720, 3740 |
| [Staff Hazards](https://marathon.karnemir.com/codex/world/perimeter/collectibles#h.5pc6x9dlfejm) | 38 | 98 |
| [Corrections and Additions](https://marathon.karnemir.com/codex/world/perimeter/collectibles#h.k8tyx4qoobfy) | 30 | 130 |
| [Vehicle maintenance](https://marathon.karnemir.com/codex/world/perimeter/collectibles#h.iks5n26e52yo) | 30 | 50 |
| [South relay](https://marathon.karnemir.com/codex/world/perimeter/collectibles#h.hxfivoxwo104) | 30 | 170 |

The specification distinguishes direct and indirect control by door type. The shuttle account records Durandal's action, while his motive remains open. The child speaks to Durandal in a recording owned by Pike II. The hauler pilot accounts share a signature and distinctive details but lack a common incident ID. The correction requests withdrawal. It does not tell us whether HR carried it out.

## Reproduction

Run `python3 work/audit.py` with `docs.json` in the same folder and the local vault and site available. The optional `VAULT_PATH` and `SITE_PATH` environment variables point to the two roots. The script reads the vault, the volume index and the published website files. It writes only the adjacent provenance JSON.

- [Public site source revision](https://github.com/bobdiscuits/marathon-brane/tree/8fce8a6bc2e9ee0e1332120a58c645beb777afb8)
- Reader ZIP SHA-256 `f21eb78934b7465beaeb8ef79a1014b3043bf48619a07263e88cef60c8371860`
- Provenance JSON SHA-256 `8a0b8e5698faed2b03f4a2b99b655f7ed8ab744d36facae97599d668d2605510`
