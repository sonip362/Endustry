# Security Policy

## Supported Versions

Only the latest release of **Endustry** receives bug fixes and security updates:

| Version | Supported |
| --- | --- |
| `0.1.x` (latest release) | :white_check_mark: |
| `< 0.1.0` | :x: |

## Reporting a Vulnerability

Because **Endustry** is a Mindustry content mod using Rhino JavaScript (`scripts/main.js`), malicious or unsafe code in scripts or release archives could affect players' local Mindustry installations.

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report them privately via:
- **GitHub Private Vulnerability Reporting:** Go to the repository's **Security → Advisories → Report a vulnerability** tab on [`sonip362/Endustry`](https://github.com/sonip362/Endustry/security).

Please include:
1. A clear description of the vulnerability and its potential impact.
2. Steps to reproduce (Mindustry version, mod version, OS).
3. Any relevant log output or proof-of-concept details (without secrets or personal data).

## Response Timeline

- **Initial acknowledgment:** within 7 days (best effort, hobby project).
- **Resolution:** confirmed issues will be patched in a new release on the [Releases](https://github.com/sonip362/Endustry/releases) page.

## Safe Usage

- Only download `Endustry.zip` from the official [GitHub Releases](https://github.com/sonip362/Endustry/releases) page.
- Endustry makes **no external network requests** and collects **no telemetry or user data**; its scripts only interact with Mindustry's local game state, rendering, audio, and `Core.settings` (for tutorial progress).
