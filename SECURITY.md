# Security policy | سياسة الأمان

Noor is a free, offline-first app: prayer times, adhkar and the Quran. If you find a security problem in the app, the website or the F-Droid repository, report it privately instead of opening a public issue.

للإبلاغ عن ثغرة: استخدم نموذج الإبلاغ الخاص من الرابط اللي تحت، مش Issues عامة.

## Reporting a vulnerability

Use GitHub's private advisory form:

https://github.com/El3mMeso/noor/security/advisories/new

Please include:

- what you found and why it matters;
- the version, from `web/version.json` or Settings, About in the app;
- where it is: the Android app, the website, or the F-Droid repository;
- the steps to reproduce, and a proof of concept or screenshot if you have one.

Do not test against other people's devices or accounts, and do not include anyone else's data in the report.

## Scope

In scope:

- the Android app built from this repository, both the release APK and the F-Droid build;
- the website at https://el3mmeso.github.io/noor and its Cloudflare copy;
- the F-Droid repository at https://el3mmeso.github.io/fdroid.

Out of scope:

- the third-party services the app talks to, such as Cloudflare, GitHub and everyayah.com; report those to them;
- the wording or accuracy of religious texts, which is not a security matter. Use the public issues for that, and see `VERIFICATION.md`.

## What to expect

This is a personal, non-commercial project. Reports are read and answered on a best-effort basis. There is no bug bounty and no guaranteed response time. Fixes go into the repository and are listed in `CHANGELOG.md`. If you want credit, say so in the report and how you would like to be named.

## Supported versions

The latest release. Older builds stay on the releases page and in the F-Droid repository so people can update normally, but fixes land in the newest build.
