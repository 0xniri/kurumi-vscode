'use strict';
const vscode = require('vscode');
const path = require('node:path');
const { LanguageClient } = require('vscode-languageclient/node');

let client;
exports.activate = async function () {
    if (!vscode.workspace.isTrusted) return;
    const command = vscode.workspace.getConfiguration('kurumi').get('executable');
    if (command !== 'kurumi' && !path.isAbsolute(command)) {
        throw new Error('Set kurumi.executable to an absolute path or kurumi.');
    }
    client = new LanguageClient('kurumi', 'Kurumi', { command, args: ['lsp'] }, {
        documentSelector: [
            { scheme: 'file', language: 'kurumi' },
            { scheme: 'untitled', language: 'kurumi' }
        ]
    });
    await client.start();
};
exports.deactivate = () => client?.stop();
