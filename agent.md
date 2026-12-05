# Run Erbil Roads with an AI assistant

[Download the project ZIP](https://github.com/lezanfakhir888/Erbil-Roads/archive/refs/tags/v1.0.0.zip)
and extract it into a normal folder. This guide is optional; you can follow the
[manual setup](START_HERE.md) instead. The download includes the Python engine,
interface, and archived road data. No account, API key, or AI service is required
to run the analysis.

## If the assistant can work in a folder

Open the extracted project folder in your coding assistant. Let it read
`AGENTS.md` and the setup guide, then give it the prompt below. If it can run the
launcher, it should report the **actual local URL** it observes, not invent one.

## If you are using a regular chat

State whether you are on Windows, macOS, or Linux. Paste the prompt below and,
if the assistant cannot read the repository, paste the relevant setup steps from
`START_HERE.md`. Then run the commands in a terminal on your own computer. A chat
without access to your computer does not start the engine for you.

## Copy this prompt

```text
Help me run the Erbil Roads GIS engine on my computer. I have downloaded and
extracted the project from https://github.com/lezanfakhir888/Erbil-Roads.

Use AGENTS.md and START_HERE.md to guide me. Check my operating system, Python
version, and whether I am in the folder containing launch.py. Show the correct
launcher command. If you can run it, verify the local /api/health response; if
you only have chat access, give me the commands to run. Do not refresh the road
data, change the research files, or publish anything.

Once the local site opens, walk me through Detailed analysis. Start with one
grid cell, then show how to draw a custom boundary and download the full
analysis ZIP. Explain road density using the clipped road kilometres and the
clipped area in square kilometres. If setup fails, help me diagnose the exact
error before changing anything.
```

## Manual shortcut

Install Python 3.11 or newer. From the extracted folder, double-click `run.bat`
on Windows or run `python3 launch.py` in a terminal on macOS/Linux. Windows
terminal users can run `py -3 launch.py` (or `python launch.py` if `py` is missing).
Keep the terminal open. Open the local address it prints and select **Detailed
analysis**. Internet is needed to install the packages on the first run; the
engine can then work offline with the bundled data.
