declare module '*.scss' {
  const content: { [className: string]: string };
  export default content;
}

declare interface RequireWithContext {
  context(
    directory: string,
    useSubdirectories?: boolean,
    regExp?: RegExp,
    mode?: string,
  ): {
    keys(): string[];
    (id: string): unknown;
  };
}

declare var require: NodeRequire & RequireWithContext;
