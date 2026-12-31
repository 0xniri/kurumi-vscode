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
