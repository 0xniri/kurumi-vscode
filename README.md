# Kurumi for VS Code

Official language support for the [Kurumi](https://kurumi.run) programming language in Visual Studio Code and Code OSS.

## 0.2.0 preview

Use a development build of Kurumi with `kurumi lsp`. Set `kurumi.executable` in user settings to an absolute path if the CLI is outside PATH. Reload the window after changing the setting. The language client runs in trusted workspaces. It starts the CLI with the single argument `lsp`.

- TextMate highlights generic parameters, traits and protocols, match expressions, async functions and interpolated strings.
- The server provides diagnostics, formatting, hover, definitions, semantic tokens and completion. Import suggestions use the SDK index and resolved project dependencies.
- Search symbols in open documents. References and checked local renames stay within the current file. Signature help covers local functions.
- Try `dccommand` and `dccomponent` inside a function with an existing Discord client. Use `itermap` after importing `std.iter.map`. The `asyncmain` and `envargs` snippets create complete entry points.

Older language servers may provide fewer features. The extension never installs a compiler. In a trusted folder containing kurumi.toml, use Tasks → Run Task to explicitly build, run or test the project. Tasks invoke the configured CLI directly. Use Kurumi: Open Starter Template to open an unsaved program. Manifest completion suggests common package fields.

## Local Installation

Install from a packaged `.vsix` file:

```sh
# VS Code
code --install-extension kurumi-0.2.0.vsix

# Code OSS
code-oss --install-extension kurumi-0.2.0.vsix
```

## Links

- [Official Website](https://kurumi.run)
- [Kurumi Documentation](https://docs.kurumi.run)
- [Source Repository](https://github.com/0xniri/kurumi-vscode)
- [Issue Tracker](https://github.com/0xniri/kurumi-vscode/issues)
- Maintainer: [@0xniri](https://github.com/0xniri)

## License

Dual-licensed under [MIT](LICENSE-MIT) OR [Apache-2.0](LICENSE-APACHE).

## Local verification

Run `npm ci --ignore-scripts` and `npm test` to check the grammar. Package the extension with `vsce package`. On a desktop with Code OSS installed, run the packaged provider tests in a temporary profile.

```sh
python3 test/host.py /absolute/path/to/kurumi kurumi-0.2.0.vsix --code code-oss --discord /absolute/path/to/kurumi/packages/discord
```
