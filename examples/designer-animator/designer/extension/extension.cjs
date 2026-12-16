const vscode = require('vscode');
exports.activate = (context) => {
  const command = vscode.commands.registerCommand('fsds.openDesigner', async () => {
    const folders = vscode.workspace.workspaceFolders;
    if (!vscode.workspace.isTrusted || folders?.length !== 1 || folders[0].uri.scheme !== 'file') {
      throw Error('Open one trusted local Designer project folder.');
    }
    const folder = folders[0].uri.fsPath;
    const { session, files } = await import('../host.mjs');
    const { surface, answer } = await import('../surface.mjs');
    const guard = () => {
      const roots = vscode.workspace.workspaceFolders;
      if (!vscode.workspace.isTrusted || roots?.length !== 1 || roots[0].uri.fsPath !== folder)
        throw Error('Workspace changed');
      const owned = files.map((f) => vscode.Uri.joinPath(roots[0].uri, f).fsPath.toLowerCase());
      if (vscode.workspace.textDocuments.some((d) => d.isDirty && owned.includes(d.uri.fsPath.toLowerCase())))
        throw Error('Save or discard the unsaved editor buffer first.');
    };
    const dispatch = session(folder, guard);
    const html = surface();
    const panel = vscode.window.createWebviewPanel('fsds.designer', 'Designer', vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [],
      retainContextWhenHidden: true,
    });
    const listener = panel.webview.onDidReceiveMessage(({ id, op }) => {
      panel.webview.postMessage({ id, ...answer(dispatch, op) });
    });
    panel.onDidDispose(() => listener.dispose());
    panel.webview.html = html;
  });
  context.subscriptions.push(command);
};
