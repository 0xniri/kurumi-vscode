// Run in a Code extension test host with a trusted, empty test workspace.
const assert = require('node:assert/strict');
const vscode = require('vscode');

exports.run = async () => {
    const ext = vscode.extensions.getExtension('kurumilang.kurumi');
    assert.equal(ext.packageJSON.version, '0.2.0');
    const root = vscode.workspace.workspaceFolders[0].uri;
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, 'main.krm'));
    assert.equal(doc.languageId, 'kurumi');
    await vscode.window.showTextDocument(doc);
    await ext.activate();
    const position = new vscode.Position(1, 18);
    const execute = (name, ...args) => vscode.commands.executeCommand('vscode.execute' + name + 'Provider', doc.uri, ...args);
    let hover;
    for (let i = 0; i < 60; i++) {
        hover = await execute('Hover', position);
        if (hover.some(h => h.contents.some(c => c.value?.includes('twice')))) break;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(hover.some(h => h.contents.some(c => c.value?.includes('twice'))), 'hover');
    const definitions = await execute('Definition', position);
    assert.equal((definitions[0].targetRange || definitions[0].range).start.line, 0);
    const completions = await execute('CompletionItem', position);
    assert.ok(completions.items.some(i => i.label === 'twice'), 'completion');
    const edits = await execute('FormatDocument', { tabSize: 4, insertSpaces: true });
    assert.ok(edits.length, 'formatting');
    const imports = await vscode.workspace.openTextDocument({ language: 'kurumi', content: 'import std.iter.ma' });
    await vscode.window.showTextDocument(imports);
    const suggestions = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider',
        imports.uri, new vscode.Position(0, 18));
    assert.ok(suggestions.items.some(i => i.label === 'std.iter.map'), 'module completion');
    const sdk = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, 'sdk.krm'));
    await vscode.window.showTextDocument(sdk);
    const discord = await vscode.commands.executeCommand("vscode.executeCompletionItemProvider", sdk.uri, sdk.lineAt(0).range.end);
    assert.ok(discord.items.some(i => i.label === "discord.client.Client"), "Discord completion");
    const refs = await execute('Reference', position);
    assert.equal(refs.length, 2, 'local declaration and use');
    const rename = await vscode.commands.executeCommand('vscode.executeDocumentRenameProvider', doc.uri, new vscode.Position(0, 9), 'value');
    assert.equal(rename.get(doc.uri).length, 2, 'parameter rename');
    const sig = await execute('SignatureHelp', new vscode.Position(1, 22));
    assert.ok(sig.signatures[0].label.includes('twice'), 'signature help');
    const symbols = await vscode.commands.executeCommand('vscode.executeWorkspaceSymbolProvider', 'twice');
    assert.ok(symbols.some(s => s.name === 'twice'), 'workspace symbols');
    const semantic = await vscode.commands.executeCommand('vscode.provideDocumentSemanticTokens', doc.uri);
    assert.ok(semantic.data.length > 0, 'semantic tokens');
    const alias = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, 'alias.krm'));
    await vscode.window.showTextDocument(alias);
    const aliasUse = new vscode.Position(1, alias.lineAt(1).text.indexOf('Count') + 1);
    const aliasDefs = await vscode.commands.executeCommand('vscode.executeDefinitionProvider', alias.uri, aliasUse);
    assert.equal((aliasDefs[0].targetRange || aliasDefs[0].range).start.line, 0, 'alias definition');
    const aliasSymbols = await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', alias.uri);
    assert.ok(aliasSymbols.some(symbol => symbol.name === 'Count'), 'alias document symbol');
    const aliasCompletion = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', alias.uri, aliasUse);
    assert.ok(aliasCompletion.items.some(item => item.label === 'Count'), 'alias completion');
    const aliasTokens = await vscode.commands.executeCommand('vscode.provideDocumentSemanticTokens', alias.uri);
    assert.ok(aliasTokens.data.some((value, index) => index % 5 === 3 && value === 3), 'alias type token');
    const tasks = await vscode.tasks.fetchTasks({ type: 'kurumi' });
    assert.deepEqual(tasks.map(t => t.definition.command).sort(), ['build','run','test']);
    for (const task of tasks) {
        assert.ok(task.execution instanceof vscode.ProcessExecution);
        assert.deepEqual(task.execution.args, [task.definition.command]);
    }
    const manifest = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, 'kurumi.toml'));
    const fields = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', manifest.uri, new vscode.Position(0,0));
    assert.ok(fields.items.some(i => i.label === '[dependencies]'), 'manifest completion');
    const broken = await vscode.workspace.openTextDocument({ language: 'kurumi', content: 'fn main() { print(unknown) }' });
    await vscode.window.showTextDocument(broken);
    for (let i = 0; i < 80; i++) {
        if (vscode.languages.getDiagnostics(broken.uri).some(d => d.code === 'K1003')) {
            await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(root, 'host-passed.txt'), Buffer.from('Kurumi host checks passed'));
            return;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Missing undefined-name diagnostic');
};
