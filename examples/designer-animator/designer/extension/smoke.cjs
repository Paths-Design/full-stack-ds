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
  const out = process.env.DESIGNER_SMOKE_OUT;
  const page = process.env.DESIGNER_SMOKE_PAGE;
  const uri = vscode.Uri.joinPath(
    vscode.workspace.workspaceFolders[0].uri,
    ...(page ? ['pages', page] : ['Design.vue']),
  );
  writeFileSync(resolve(out, 'workspace-ok'), 'isolated profile');
  if (!vscode.workspace.isTrusted) {
    console.log('Awaiting trust for disposable workspace');
    await new Promise((resolve) => vscode.workspace.onDidGrantWorkspaceTrust(resolve));
  }
  const buffer = page && (await vscode.workspace.openTextDocument(uri));
  if (buffer) await vscode.window.showTextDocument(buffer);
  await vscode.commands.executeCommand('fsds.openDesigner');
  console.log('Opened Designer in VS Code', vscode.version);
  const flag = resolve(out, 'end');
  const marker = resolve(out, 'check-buffer');
  // Keep the isolated extension host alive for the complete UI replay.
  // The workbench signals completion in finally. A lost driver must fail.
  const deadline = Date.now() + 5 * 60_000;
  while (!existsSync(flag)) {
    if (Date.now() > deadline) throw Error('Designer workbench did not finish the replay');
    if (page && existsSync(resolve(out, 'check-saved')) && !existsSync(resolve(out, 'buffer.json'))) {
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc);
      if (doc.isDirty) throw Error('Unexpected unsaved changes after Designer apply');
      writeFileSync(resolve(out, 'buffer.json'), doc.getText());
    }
    if (
      page === 'index.json' &&
      existsSync(resolve(out, 'edit-guide')) &&
      !existsSync(resolve(out, 'edited.json'))
    ) {
      // Keep the very same source buffer open across Designer's coordinated save.
      if (buffer.isClosed || buffer.isDirty) throw Error('Lost clean IDE source buffer');
      const at = buffer.getText().indexOf('"Open guide"');
      if (at >= 0) {
        writeFileSync(resolve(out, 'received.json'), buffer.getText());
        const change = new vscode.WorkspaceEdit();
        change.replace(
          uri,
          new vscode.Range(buffer.positionAt(at), buffer.positionAt(at + 12)),
          '"Read guide"',
        );
        if (!(await vscode.workspace.applyEdit(change)) || !(await buffer.save()))
          throw Error('IDE edit failed');
        writeFileSync(resolve(out, 'edited.json'), buffer.getText());
      }
    }
    if (existsSync(marker)) {
      const document = await vscode.workspace.openTextDocument(uri);
      if (document.isDirty) throw Error('Expected clean disposable buffer');
      const change = new vscode.WorkspaceEdit();
      change.insert(uri, new vscode.Position(0, 0), page ? ' ' : '<!-- unsaved fixture edit -->\n');
      if (!(await vscode.workspace.applyEdit(change)) || !document.isDirty)
        throw Error('Expected dirty buffer');
      writeFileSync(resolve(out, 'dirty'), 'unsaved fixture edit');
      for (let j = 0; j < 100 && !existsSync(flag); j++) await new Promise((done) => setTimeout(done, 100));
      if (!document.isDirty) throw Error('Lost unsaved edit');
      return;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
};
