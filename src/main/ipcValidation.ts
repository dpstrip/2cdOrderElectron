/** Checks that an IPC request came from this application's current main frame. */
export function isTrustedRenderer(
  sender: object,
  senderFrame: object | null,
  expectedWebContents: object | undefined,
  expectedMainFrame: object | undefined,
): boolean {
  return (
    expectedWebContents !== undefined &&
    expectedMainFrame !== undefined &&
    sender === expectedWebContents &&
    senderFrame === expectedMainFrame
  );
}

/** Accepts only an invoke request that carries no renderer-controlled payload. */
export function hasNoPayload(payload: unknown): payload is undefined {
  return payload === undefined;
}

/** Extracts a UUID run identifier from an exact-shape cancel request. */
export function parseCancelPayload(payload: unknown): string | undefined {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return undefined;
  }

  const record = payload as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length !== 1 ||
    keys[0] !== 'runId' ||
    typeof record.runId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      record.runId,
    )
  ) {
    return undefined;
  }

  return record.runId;
}
