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
  const marker = resolve(process.env.DESIGNER_SMOKE_DIR, '..', 'check-buffer');
  for (let i = 0; i < 600 && !existsSync(flag); i++) {
    if (existsSync(marker)) {
      const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'Design.vue');
      const document = await vscode.workspace.openTextDocument(uri);
      if (document.isDirty) throw Error('Expected clean disposable buffer');
      const change = new vscode.WorkspaceEdit();
      change.insert(uri, new vscode.Position(0, 0), '<!-- unsaved fixture edit -->\n');
      if (!(await vscode.workspace.applyEdit(change)) || !document.isDirty)
        throw Error('Expected dirty buffer');
      writeFileSync(resolve(process.env.DESIGNER_SMOKE_DIR, '..', 'dirty'), 'unsaved fixture edit');
      for (let j = 0; j < 100 && !existsSync(flag); j++) await new Promise((done) => setTimeout(done, 100));
      if (!document.isDirty) throw Error('Lost unsaved edit');
      return;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
};
