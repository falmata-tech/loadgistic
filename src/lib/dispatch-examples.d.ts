export type ExampleDispatchGroup=''|'express'|'freight'|'depot';
export const exampleDispatchGroups: readonly {id:ExampleDispatchGroup;label:string}[];
export const exampleGroupVehicles:Record<ExampleDispatchGroup,readonly string[]>;
export function isExampleDispatchGroup(value:unknown):value is ExampleDispatchGroup;
export function matchesExampleDispatchGroup(group:ExampleDispatchGroup,configuration:string|null|undefined):boolean;
export function filterExampleDispatchGroup<T extends {configuration?:string|null;cargo_configuration?:string|null}>(
  rows:readonly T[],group:ExampleDispatchGroup
):T[];
export function previewAssignmentCheck(group:ExampleDispatchGroup,use?:'EXCLUSIVE'|'SHARED',partial?:boolean):string;
export const exampleWorkflowDescriptions: Readonly<Record<ExampleDispatchGroup,string>>;
export function previewStopChoices(group:ExampleDispatchGroup):readonly string[];
