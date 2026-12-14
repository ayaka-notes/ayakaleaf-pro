# Contributing to Ayakaleaf

Ayakaleaf is built on Overleaf Community Edition. We leave the original Overleaf code as it is (except for very small changes and fixes that cannot be avoided) and add our features as modules and services of our own, so each new Overleaf release merges cleanly. This keeps Ayakaleaf maintainable, so the project and the tools built around it can last for the long term.

We accept pull requests that:

- Add or fix a module in `services/web/modules/`.
- Add or fix a service of our own, such as `services/third-party-datastore` or `services/linked-url-proxy`, or add a new one when a feature needs it.
- Maintain the scripts the project needs: build, CI, `develop/` and the E2E toolkit in `server-ce/test/toolkit/`.

Please keep in mind:

- We do not accept changes to Overleaf's own code (`services/web/app/src`, the core of `services/web/frontend/js`, and the services that come from Overleaf). If you hit a bug there, or your module needs a hook there, open an issue first.
- New UI text goes in `services/web/locales/locales_patches/added/`, for every language, not in `services/web/locales/*.json`.
- Keep each pull request to one topic. Do not reformat, rename or rewrite code your change is not about.
- Add an E2E case for your fix or feature in `server-ce/test/toolkit/suites/`, in the folder of the module it changes.

The Contributor License Agreement checkbox in the pull request template comes from Overleaf's template. You do not need to sign it for Ayakaleaf. Feel free to open a pull request!

---

# Contributing to Overleaf

Thank you for reading this! If you'd like to report a bug or join in the development
of Overleaf, then here are some notes on how to do that.

## Reporting bugs and opening issues

If you'd like to report a bug or open an issue, please **[check if there is an existing issue](https://github.com/overleaf/overleaf/issues).**
If there is then please add any more information that you have, or give it a 👍.

When submitting an issue please describe the issue as clearly as possible, including how to
reproduce the bug, which situations it appears in, what you expected to happen, and what actually happens.
If you can include a screenshot for front end issues that is very helpful.

**Note**: If you are using [www.overleaf.com](www.overleaf.com) and have a problem, or if you would like to request a new feature, please contact the Support team at support@overleaf.com. Raise an issue here only to report bugs in the Community Edition release of Overleaf.

## Pull Requests

See [our wiki](https://github.com/overleaf/overleaf/wiki)
for how to manage the Overleaf development environment and for our developer guidelines.

We love pull requests, so be bold with them! Don't be afraid of going ahead
and changing something, or adding a new feature. We're very happy to work with you
to get your changes merged into Overleaf.

If you're looking for something to work on, have a look at the [open issues](https://github.com/overleaf/overleaf/issues).

## Security

Please see [our security policy](https://github.com/overleaf/overleaf/security/policy) if you would like to report a potential security vulnerability.

## Contributor License Agreement

Before we can accept any contributions of code, we need you to agree to our
[Contributor License Agreement](https://docs.google.com/forms/d/e/1FAIpQLSef79XH3mb7yIiMzZw-yALEegS-wyFetvjTiNBfZvf_IHD2KA/viewform?usp=sf_link).
This is to ensure that you own the copyright of your contribution, and that you
agree to give us a license to use it in both the open source version, and the version
of Overleaf running at www.overleaf.com, which may have additional changes.
