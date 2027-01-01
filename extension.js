'use strict';
const vscode = require('vscode');
const path = require('node:path');
const { LanguageClient } = require('vscode-languageclient/node');

const fs = require('node:fs/promises');
const actions = ['build', 'run', 'test'];
async function executable(name) {
    if (name !== 'kurumi' && !path.isAbsolute(name)) return;
    const candidates = name === 'kurumi'
        ? (process.env.PATH || '').split(path.delimiter).filter(p => path.isAbsolute(p)).map(p => path.join(p, name))
        : [name];
    for (const candidate of candidates) {
        try {
            await fs.access(candidate, fs.constants.X_OK);
            if ((await fs.stat(candidate)).isFile()) return candidate;
        } catch { /* Check the next PATH directory. */ }
    }
}

function projectTask(folder, command, action) {
    if (!vscode.workspace.isTrusted || !folder?.uri || folder.uri.scheme !== 'file' || !actions.includes(action)) return;
    const execution = new vscode.ProcessExecution(command, [action], { cwd: folder.uri.fsPath });
    const task = new vscode.Task({ type: 'kurumi', command: action }, folder, action, 'Kurumi', execution);
    if (action !== 'run') task.group = action === 'build' ? vscode.TaskGroup.Build : vscode.TaskGroup.Test;
    return task;
}

const starters = {
    'Console': 'fn main() {\n    print("Hello, Kurumi")\n}\n',
    'Command line': 'import std.env.args\n\nfn main() {\n    for argument in args() { print(argument) }\n}\n'
};

let client;
exports.activate = async function (context) {
    if (!vscode.workspace.isTrusted) return;
    context.subscriptions.push(vscode.commands.registerCommand('kurumi.template', async () => {
        const choice = await vscode.window.showQuickPick(Object.keys(starters), { title: 'Kurumi starter' });
        if (choice) await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({
            language: 'kurumi', content: starters[choice]
        }));
    }));
    context.subscriptions.push(vscode.languages.registerCompletionItemProvider(
        { scheme: 'file', pattern: '**/kurumi.toml' }, {
            provideCompletionItems() {
                return ['[package]','[dependencies]','name = "app"','version = "0.1.0"','entry = "src/main.krm"']
                    .map(name => new vscode.CompletionItem(name, vscode.CompletionItemKind.Property));
            }
        }
    ));
    const command = await executable(vscode.workspace.getConfiguration('kurumi').get('executable'));
    if (!command || !path.isAbsolute(command)) {
        void vscode.window.showErrorMessage('Kurumi CLI not found. Install Kurumi or set kurumi.executable to its absolute path and reload.', 'Installation guide')
            .then(choice => { if (choice) return vscode.env.openExternal(vscode.Uri.parse('https://docs.kurumi.run/getting-started/quick-start/')); });
        return;
    }
    context.subscriptions.push(vscode.tasks.registerTaskProvider('kurumi', {
        async provideTasks() {
            const tasks = [];
            for (const folder of vscode.workspace.workspaceFolders || []) {
                if (folder.uri.scheme !== 'file') continue;
                try { await vscode.workspace.fs.stat(vscode.Uri.joinPath(folder.uri, 'kurumi.toml')); }
                catch { continue; }
                for (const action of actions) tasks.push(projectTask(folder, command, action));
            }
            return tasks.filter(Boolean);
        },
        resolveTask(task) { return projectTask(task.scope, command, task.definition.command); }
    }));
    client = new LanguageClient('kurumi', 'Kurumi', { command, args: ['lsp'] }, {
        documentSelector: [
            { scheme: 'file', language: 'kurumi' },
            { scheme: 'untitled', language: 'kurumi' }
        ]
    });
    await client.start();
};
exports.deactivate = () => client?.stop();
