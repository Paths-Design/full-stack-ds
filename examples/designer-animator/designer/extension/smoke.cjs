const vscode = require('vscode');
const { existsSync, writeFileSync, realpathSync } = require('node:fs');
const { resolve } = require('node:path');
exports.run = async () => {
  if (
    vscode.workspace.workspaceFolders?.length !== 1 ||
    realpathSync(vscode.workspace.workspaceFolders[0].uri.fsPath) !==
      realpathSync(process.env.DESIGNER_SMOKE_DIR)
  )
    throw Error('Unexpected workspace');
  writeFileSync(resolve(process.env.DESIGNER_SMOKE_DIR, '..', 'workspace-ok'), 'isolated profile');
  if (!vscode.workspace.isTrusted) {
    console.log('Awaiting trust for disposable workspace');
    await new Promise((resolve) => vscode.workspace.onDidGrantWorkspaceTrust(resolve));
  }
  await vscode.commands.executeCommand('fsds.openDesigner');
  console.log('Opened Designer in VS Code', vscode.version);
  const flag = resolve(vscode.workspace.workspaceFolders[0].uri.fsPath, '..', 'end');
  for (let i = 0; i < 600 && !existsSync(flag); i++) await new Promise((done) => setTimeout(done, 100));
};
