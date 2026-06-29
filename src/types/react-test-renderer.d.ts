declare module 'react-test-renderer' {
  import * as React from 'react';

  export interface ReactTestInstance {
    props: Record<string, unknown>;
    findAllByType(type: unknown): ReactTestInstance[];
    findAllByProps(props: Record<string, unknown>): ReactTestInstance[];
    findByProps(props: Record<string, unknown>): ReactTestInstance;
  }

  export interface ReactTestRenderer {
    root: ReactTestInstance;
  }

  export function act(callback: () => void): void;
  export function create(element: React.ReactElement): ReactTestRenderer;
}
