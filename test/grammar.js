// Run with vscode-textmate and vscode-oniguruma on the Node module path.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const tm = require('vscode-textmate');
const onig = require('vscode-oniguruma');

async function test() {
    const bytes = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'));
    await onig.loadWASM(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const registry = new tm.Registry({
        onigLib: Promise.resolve({
            createOnigScanner: patterns => new onig.OnigScanner(patterns),
            createOnigString: text => new onig.OnigString(text)
        }),
        loadGrammar: async () => require('../syntaxes/kurumi.tmLanguage.json')
    });
    const grammar = await registry.loadGrammar('source.kurumi');
    for (const [source, token, scope] of [
        ['trait Named {', 'Named', 'entity.name.type'],
        ['struct Item {', 'Item', 'entity.name.type'],
        ['enum State {', 'State', 'entity.name.type'],
        ['pub type Labels = List<str>', 'Labels', 'entity.name.type'],
        ['fn show<T: Named>(x: T)', 'T', 'entity.name.type.parameter'],
        ['async fn run()', 'async', 'keyword.control'],
        ['match await task {', 'await', 'keyword.control'],
        ['match await task {', 'match', 'keyword.control'],
        ['print(f"total: {count + 1}")', 'count', 'meta.embedded.expression'],
        ['print("plain // text")', '//', 'string.quoted.double']
    ]) {
        const offset = source.indexOf(token);
        const hit = grammar.tokenizeLine(source, tm.INITIAL).tokens.find(t => t.startIndex <= offset && offset < t.endIndex);
        assert.ok(hit.scopes.some(s => s.startsWith(scope)), JSON.stringify({source, hit}));
    }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
