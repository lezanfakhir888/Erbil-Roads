# Working with Erbil Roads

This repository is the runnable source for the Erbil Road Density Atlas. Read
[START_HERE.md](START_HERE.md) for setup and [agent.md](agent.md) for a user-facing
prompt. The public Pages deployment serves the static atlas in `dist`. The
Python engine for new analyses runs locally on the user's computer.

## Help someone launch it

1. Identify their operating system and confirm that Python 3.11 or newer is
   available. Work in the extracted folder containing `launch.py`, not `dist`.
2. On Windows, suggest `run.bat` or `py -3 launch.py` (`python launch.py` if `py`
   is unavailable). On macOS/Linux, use `python3 launch.py`. The launcher creates
   `.venv` and installs the pinned dependencies on its first run; the first run
   needs internet. Do not replace the archived data or require QGIS or an API key.
3. Open the `http://127.0.0.1:<port>/` address printed by the launcher. The usual
   port is 8000; use the printed value if a different port is selected. Use
   **Detailed analysis**, then select a cell or draw an area, run the analysis,
   and download the result ZIP. Keep the terminal open until finished.
4. To diagnose a setup with tool access, check `/api/health` on that local
   address for JSON with `detailed_analysis: true`. An HTML response from the
   public Pages site is expected, not an engine failure. In a chat without host
   access, provide commands for the user; ask for the exact error rather than
   claiming you installed or tested anything.

## Code and commands

| Path | Purpose |
| --- | --- |
| `launch.py`, `requirements.txt` | Local environment, dependency pins and startup |
| `app.py` | Loopback HTTP server, health endpoint, analysis and ZIP endpoints |
| `detail_analysis.py`, `analysis.py` | Metric geometry, validation, results and exports |
| `dist/index.html`, `dist/detailed.html` | Overview and local detailed-analysis interfaces |
| `tools/prepare_data.py`, `tools/build_map_assets.py` | Rebuild analysis data and map assets |
| `dist/study/v1/`, `tools/build_research_release.py` | Versioned research results and reproducibility checks |

From the project folder, after the local launcher has set up `.venv`:

```powershell
# Windows
.\.venv\Scripts\python.exe -m unittest discover -s tests
node --test (Get-ChildItem tests -Filter '*.test.mjs' | ForEach-Object FullName)
```

```sh
# macOS/Linux
.venv/bin/python -m unittest discover -s tests
node --test tests/*.test.mjs
```

Node is for the JavaScript tests, not for normal use. Use `tools/build_research_release.py`
as a module (`python -m tools.build_research_release`) only if asked to reproduce
the archive; the launcher does not need that build step.

## Preserve the research record

- The baseline is the bundled OpenStreetMap snapshot of 11 November 2026. Leave
  the raw archive, fingerprints, numeric results and report figure URLs intact
  unless asked to create a separate, clearly versioned study. Do not use a data
  refresh to troubleshoot setup. See [data attribution](DATA_LICENSE.md).
- Use clipped mapped road length (km) divided by clipped area (km²), measured in
  EPSG:32638. The dashed 150 m closure defines an area; it contributes no road
  length and is not an official road alignment. A calculation check is not a
  field survey or a test of map completeness.
- Preserve English and Kurdish Sorani translation keys together for UI changes.
  Keep the online download instructions and local working controls separate.
- Keep `.venv`, generated analysis reports, credentials, and local paths out of
  commits. Leave hosting, Git remotes, and published deployments unchanged
  unless the user explicitly asks to change them.
