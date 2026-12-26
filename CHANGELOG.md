# Changelog

## [0.4.3]

### Changed

- Updated development dependencies.

## [0.4.2]

### Fixed

- The footer now shows the DeepSeek balance even when funds are insufficient, highlights negative balances and no longer reports missing data as zero.

## [0.4.1]

### Changed

- The DeepSeek peak pricing label now reads `peak until 07:00` without a separator before the local end time.

## [0.4.0]

### Changed

- **Breaking:** Moving the branch and local changes to the editor border now requires `@k03mad/pi-ui-editor` 0.5.0 or later instead of `@k03mad/pi-ui-timer`.

## [0.3.0]

### Added

- With Pi UI Timer 0.4.0 or later, the branch and local changes move to the editor’s bottom border when the top footer line is too long. They return when the line fits again.

## [0.2.1]

### Fixed

- Background Git checks no longer run the repository’s `core.fsmonitor` hook.

### Changed

- The screenshot now shows added lines, removed lines and untracked files next to the branch.

## [0.2.0]

### Added

- The Git branch now shows lines added, lines removed and untracked files in the branch color.

### Changed

- Each footer line now gives unused space to the longer side before truncating text, with at least two spaces between sides.

## [0.1.9]

### Changed

- Shortened the README sections on costs and provider lookups and reduced the screenshot size.

## [0.1.8]

### Changed

- Updated the README menu, package link and screenshot so they work on GitHub, npm and pi.dev.

## [0.1.7]

### Changed

- Updated development dependencies.

## [0.1.6]

### Changed

- The README menu now links to npm packages on npm and repositories on GitHub.

## [0.1.5]

### Changed

- The Git branch and its icon now match the editor border color as the thinking level changes.

## [0.1.4]

### Changed

- Context usage, cache hit rate, OpenAI quotas and DeepSeek balance now use the same dim text as speed and cost. Only warnings and errors stand out.

## [0.1.3]

### Changed

- The README and Pi package gallery now share the same SVG screenshot.

## [0.1.2]

### Changed

- Simplified how the footer applies defaults when the `ui-footer` settings section is missing.

## [0.1.1]

### Changed

- Updated development dependencies.

## [0.1.0]

- Initial release.
