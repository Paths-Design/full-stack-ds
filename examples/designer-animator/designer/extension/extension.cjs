const vscode = require('vscode');
const { existsSync, realpathSync } = require('node:fs');
const { join, relative, sep } = require('node:path');

function inside(root, path) {
  const name = relative(root, path);
  return name !== '..' && !name.startsWith('..' + sep) && !require('node:path').isAbsolute(name);
}

exports.activate = (context) => {
  const command = vscode.commands.registerCommand('fsds.openDesigner', async (uri) => {
    const folders = vscode.workspace.workspaceFolders;
    if (!vscode.workspace.isTrusted || folders?.length !== 1 || folders[0].uri.scheme !== 'file') {
      throw Error('Open one trusted local Designer project folder.');
    }
    const folder = folders[0].uri.fsPath;
    const { surface, answer } = await import('../surface.mjs');
    const root = existsSync(join(folder, 'app.json')) ? folder : join(folder, 'examples', 'declarative-app');
    const pageMode =
      existsSync(join(root, 'app.json')) &&
      existsSync(join(root, 'pages')) &&
      !existsSync(join(folder, 'design.json'));
    const verify = () => {
      const roots = vscode.workspace.workspaceFolders;
      if (!vscode.workspace.isTrusted || roots?.length !== 1 || roots[0].uri.fsPath !== folder)
        throw Error('Workspace changed');
    };
    let dispatch,
      title = 'Designer';
    if (pageMode) {
      const { editablePages, pageSession } = await import('../page-host.mjs');
      const original = realpathSync(root);
      const guard = () => {
        verify();
        if (original !== realpathSync(root) || !inside(realpathSync(folder), original))
          throw Error('Application is outside this workspace.');
        for (const doc of vscode.workspace.textDocuments) {
          if (!doc.isDirty || doc.uri.scheme !== 'file') continue;
          const path = doc.uri.fsPath;
          const local = relative(original, existsSync(path) ? realpathSync(path) : path)
            .split(sep)
            .join('/')
            .toLowerCase();
          if (
            local === 'app.json' ||
            local === 'resources.json' ||
            local === '.designer-flow.json' ||
            (local.startsWith('pages/') && local.endsWith('.json'))
          )
            throw Error('Save or discard the unsaved editor buffer first.');
        }
      };
      guard();
      const choices = editablePages(root);
      const selected = uri ?? vscode.window.activeTextEditor?.document.uri;
      const file =
        selected?.scheme === 'file'
          ? relative(join(root, 'pages'), selected.fsPath).split(sep).join('/')
          : '';
      if ((uri || inside(join(root, 'pages'), selected?.fsPath ?? folder)) && !choices.includes(file))
        throw Error('Choose a Vue page under pages/. Server-only resource routes are read-only.');
      const page = choices.includes(file)
        ? file
        : choices.includes('index.json')
          ? 'index.json'
          : await vscode.window.showQuickPick(choices, {
              title: 'Designer · Open a Vue page',
              placeHolder: 'Choose an authored page under pages/',
            });
      if (!page) return;
      dispatch = pageSession(root, page, guard);
      title = 'Designer · ' + page;
    } else {
      if (!existsSync(join(folder, 'design.json')))
        throw Error('Open the declarative-app folder or its repository root, or open a Designer project.');
      const { session, files } = await import('../host.mjs');
      dispatch = session(folder, () => {
        verify();
        const owned = files.map((f) => join(folder, f).toLowerCase());
        if (
          vscode.workspace.textDocuments.some((d) => d.isDirty && owned.includes(d.uri.fsPath.toLowerCase()))
        )
          throw Error('Save or discard the unsaved editor buffer first.');
      });
    }
    const html = surface('', undefined, pageMode);
    const panel = vscode.window.createWebviewPanel('fsds.designer', title, vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [],
      retainContextWhenHidden: true,
    });
    const listener = panel.webview.onDidReceiveMessage(({ id, op }) => {
      const response = answer(dispatch, op);
      if (pageMode && response.state?.file) panel.title = 'Designer · ' + response.state.file;
      panel.webview.postMessage({ id, ...response });
    });
    panel.onDidDispose(() => listener.dispose());
    panel.webview.html = html;
  });
  context.subscriptions.push(command);
};
