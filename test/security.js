// Offline activation tests. Any LanguageClient construction fails immediately.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../extension.js'), 'utf8');
const manifest = require('../package.json');
assert.equal(manifest.capabilities.untrustedWorkspaces.supported, false);

async function activate(trusted, configured) {
    const errors = [];
    const api = {
        workspace: {
            isTrusted: trusted,
            getConfiguration: () => ({ get: () => configured })
        },
        commands: { registerCommand() { assert.ok(trusted); } },
        languages: { registerCompletionItemProvider() { assert.ok(trusted); } },
        window: { async showErrorMessage(message) { errors.push(message); } }
    };
    const extension = {};
    vm.runInNewContext(source, {
        exports: extension,
        require(name) {
            if (name === 'vscode') return api;
            if (name === 'vscode-languageclient/node') return {
                LanguageClient: class { constructor() { assert.fail('Unexpected LSP start'); } }
            };
            return require(name);
        }
    });
    await extension.activate({ subscriptions: [] });
    return errors;
}

(async () => {
    assert.deepEqual(await activate(false, process.execPath), []);
    for (const name of ['./kurumi', '/dev/null/kurumi']) {
        const errors = await activate(true, name);
        assert.equal(errors.length, 1);
        assert.match(errors[0], /Kurumi CLI not found.*kurumi.executable/);
    }
    console.log('Untrusted workspace, relative path and missing compiler checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
