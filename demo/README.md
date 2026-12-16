# Demo

Run `./demo/run.sh` with [Pi](https://pi.dev) and Git on your PATH. Press `Ctrl+D` to exit.

The script opens a sample session in a temporary Git repository and Pi profile. The conversation, test output and usage figures are examples. Pi runs offline with placeholder credentials and the preview extension supplies fast mode and subscription limits. No model request or test run is needed.

## Screenshot

Run `./demo/screenshot.sh` with ImageMagick 7 to rebuild `screenshot.png` from `demo/original.png`. The script highlights the footer, dims the rest of the window and removes empty space above the editor. If you replace the original, remove private data and metadata first and adjust `region` and `-chop` to match the new image.
