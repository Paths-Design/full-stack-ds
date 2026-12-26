# @fsds/angular

Node 22.19 or later is required for Node tooling and package consumption. Browser runtime requirements follow the framework peers.

Full Stack DS components for angular.

Install the framework peer dependencies declared in package.json and @fsds/tokens. Component props and public data types are exported from the package root.

```ts
import { Component } from '@angular/core';
import { ButtonComponent } from '@fsds/angular';
import '@fsds/tokens/tokens.css';
import '@fsds/angular/styles.css';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [ButtonComponent],
  template: '<fsds-button>Continue</fsds-button>',
})
export class Example {}
```

The library ships partial Angular compilation for the standard Angular linker. Use a compatible Angular compiler and build pipeline.

For breadcrumb composition, add `BreadcrumbsComponent` and `BreadcrumbsItemComponent` to the consumer's standalone imports. The attribute selector preserves native ordered-list ancestry:

```html
<fsds-breadcrumbs ariaLabel="Page location" separator="›">
  <li fsdsBreadcrumbsItem><a href="/">Home</a></li>
  <li fsdsBreadcrumbsItem><span>Settings</span></li>
</fsds-breadcrumbs>
```

The existing `<fsds-breadcrumbs-item>` selector also exposes list-item semantics. Localize `ariaLabel`; author `aria-current="page"` on a current-page link. A terminal non-link label can omit that attribute. `separator=""` hides the decorative dividers.

Component-specific semantics, composition examples, and supported behavior are documented in the [repository](https://github.com/Paths-Design/full-stack-ds). A package build alone does not establish accessibility or native device compatibility for every component.

## Navigation branches

Import `NavTreeComponent` and `NavTreeItemComponent` from `@fsds/angular` in your standalone component. The branch provides the nested list. Group its items in an `<ng-container>` so the template parser keeps them inside the branch.

```html
<ul>
  <li fsdsNavTree label="Guides" href="/guides">
    <ng-container>
      <li fsdsNavTreeItem><a href="/guides/start" aria-current="page">Getting started</a></li>
    </ng-container>
  </li>
</ul>
```

## License

MIT, copyright DesignPaths, LLC. The bundled THIRD_PARTY_NOTICES preserves upstream Lucide and Feather attribution and license texts. The distributed icon catalog excludes the adapted glyphs identified there.
