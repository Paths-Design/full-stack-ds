import { emitBoxModelBoundaryCss } from '../../box-model.js';
import { INTERACTION_RUNTIME_SOURCE } from "../../interaction-runtime.js";
/**
 * Angular FrameworkEmitter.
 *
 * Produces Angular 17+ standalone components (`.component.ts`) driven by
 * `ComponentIR`. Output composes the `StackComponent` primitive from
 * `@fsds/angular/primitives` and uses Angular signals for
 * reactive class-name computation.
 *
 * Scope:
 *   - Standalone `@Component` with inline template + signal-based classes.
 *   - Class recipe driven by `ComponentIR.classRecipe`.
 *   - Variant props with defaults via `@Input()`.
 *   - Behavior hook (`useX.ts`) when the IR has channels / focus / portal.
 *   - Shared CSS via `emitCss(ir)`.
 *   - Tests deferred (Angular test runner not yet wired into workspace).
 */
import fs from "node:fs";
import path from "node:path";
import { emitCss, emitTokensCss } from "../../css.js";
import type {
  EmitOptions,
  FrameworkEmitter,
  GeneratedFile,
} from "../../emitter.js";
import type { ComponentIR } from "../../ir.js";
import type { PrimitiveIR } from "../../primitive-contract.js";
import { generateAngularComponentSource, generateAngularCompoundStateParts, generateAngularDisclosureStateParts } from "./component-source.js";
import { generateAngularStackPrimitiveSource } from "./primitive-source.js";
import { generateAngularHookSource } from "./hook-source.js";
import { generateAngularBarrel } from "./barrel.js";
import { generateAngularTest } from "./tests.js";
import { isCompoundStateContainer, isDisclosureContainer } from "../react/hook-source.js";
import {
  generateAngularSurfaceFiles,
  isSurfaceComponent,
} from "./surface-emit.js";
import { generateAngularSurfaceTest } from "./surface-tests.js";

export function createAngularEmitter(): FrameworkEmitter {
  return {
    id: "angular",
    shipsContentTransformRuntime: true,

    emitComponent(ir: ComponentIR, _opts: EmitOptions): GeneratedFile[] {
      // F-2C-4: Presence-surface family. Emits five files (root,
      // default-host trigger component, attribute directive, content,
      // composable in emitHook).
      if (isSurfaceComponent(ir)) {
        const surfaceFiles = generateAngularSurfaceFiles(ir);
        const css = emitCss(ir);
        const tokensCss = emitTokensCss(ir);
        return [
          { relativePath: `${ir.name}/${ir.name}.component.ts`, contents: surfaceFiles.rootComponent, preservable: true },
          { relativePath: `${ir.name}/${ir.name}.css`, contents: css, preservable: true },
          { relativePath: `${ir.name}/${ir.name}.tokens.css`, contents: tokensCss, preservable: true },
          { relativePath: `${ir.name}/${ir.name}Trigger.component.ts`, contents: surfaceFiles.triggerComponent, preservable: true },
          { relativePath: `${ir.name}/${ir.name}Trigger.directive.ts`, contents: surfaceFiles.triggerDirective, preservable: true },
          { relativePath: `${ir.name}/${ir.name}Content.component.ts`, contents: surfaceFiles.contentComponent, preservable: true },
        ];
      }
      const component = generateAngularComponentSource(ir);
      const css = emitCss(ir);
      const tokensCss = emitTokensCss(ir);
      const files: GeneratedFile[] = [
        {
          relativePath: `${ir.name}/${ir.name}.component.ts`,
          contents: component,
          preservable: true,
        },
        {
          relativePath: `${ir.name}/${ir.name}.css`,
          contents: css,
          preservable: true,
        },
        {
          relativePath: `${ir.name}/${ir.name}.tokens.css`,
          contents: tokensCss,
          preservable: true,
        },
      ];
      if (isDisclosureContainer(ir)) {
        // Repeated-disclosure container (Accordion): Item/Trigger/Content
        // component files wired via the DI disclosure context token.
        for (const part of generateAngularDisclosureStateParts(ir)) {
          files.push({
            relativePath: `${ir.name}/${part.name}.component.ts`,
            contents: part.content,
            preservable: true,
          });
        }
      } else if (isCompoundStateContainer(ir)) {
        // Compound-state-container: emit sub-component files (List, Tab, Panel)
        // wired via Angular DI InjectionToken context.
        for (const part of generateAngularCompoundStateParts(ir)) {
          files.push({
            relativePath: `${ir.name}/${part.name}.component.ts`,
            contents: part.content,
            preservable: true,
          });
        }
      }
      return files;
    },

    emitTests(ir: ComponentIR, _opts: EmitOptions): GeneratedFile[] {
      if (isSurfaceComponent(ir)) {
        return [
          {
            relativePath: `${ir.name}/__tests__/${ir.name}.test.ts`,
            contents: generateAngularSurfaceTest(ir),
            preservable: true,
          },
        ];
      }
      return [
        {
          relativePath: `${ir.name}/__tests__/${ir.name}.test.ts`,
          contents: generateAngularTest(ir),
          preservable: true,
        },
      ];
    },

    emitPrimitives(ir: PrimitiveIR, _opts: EmitOptions): GeneratedFile[] {
      return [
        { relativePath: "box-model.css", contents: emitBoxModelBoundaryCss() },
        { relativePath: "interaction.ts", contents: INTERACTION_RUNTIME_SOURCE },
        {
          relativePath: `${ir.name}.component.ts`,
          contents: generateAngularStackPrimitiveSource(ir),
        },
      ];
    },

    emitHook(ir: ComponentIR, _opts: EmitOptions): GeneratedFile[] {
      if (isSurfaceComponent(ir)) {
        const surfaceFiles = generateAngularSurfaceFiles(ir);
        return [
          {
            relativePath: `${ir.name}/use${ir.name}.ts`,
            contents: surfaceFiles.composable,
            preservable: true,
          },
        ];
      }
      const source = generateAngularHookSource(ir);
      if (!source) return [];
      return [
        {
          relativePath: `${ir.name}/use${ir.name}.ts`,
          contents: source,
          preservable: true,
        },
      ];
    },

    emitBarrel(componentNames: string[], componentsRoot?: string): string {
      return generateAngularBarrel(componentNames, componentsRoot);
    },

    discoverComponentIds(componentsRoot: string): string[] {
      if (!fs.existsSync(componentsRoot)) return [];
      return fs.readdirSync(componentsRoot).filter((d) => {
        const component = path.join(componentsRoot, d, `${d}.component.ts`);
        return fs.existsSync(component);
      });
    },
  };
}
