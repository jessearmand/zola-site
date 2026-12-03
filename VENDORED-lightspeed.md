# Vendored Theme: lightspeed

This site's layout templates and base stylesheet were vendored from the
[lightspeed](https://github.com/carpetscheme/lightspeed) Zola theme (MIT
license, preserved in `LICENSE-lightspeed.md`).

- **Upstream repository:** `https://github.com/carpetscheme/lightspeed`
- **Upstream commit:** `5cfac20985395bde37b4860b521e674b43842238`
- **Vendored files:** `templates/index.html`, `templates/page.html`,
  `templates/404.html`, `templates/components.html`, and `sass/style.scss`

Because Zola 0.23 moved to Tera v2 (removing macros and shortcodes) and loads
theme templates even when overridden, the theme was vendored directly into the
site's top-level `templates/` and `sass/` directories rather than kept under
`themes/lightspeed/` as a git submodule, and ported to Tera v2.
