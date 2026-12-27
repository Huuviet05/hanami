"use client";

import { useEffect, useState } from "react";
import type { Cue } from "./captions";
import { rubyParts, type Reading } from "./transcript";

export function useReadings(cues: Cue[], enabled: boolean) {
  const [state, setState] = useState<{ for: Cue[]; failed?: boolean; data: Map<string, Reading[]> }>();
  useEffect(() => {
    if (!enabled || !cues.length || state?.for === cues) return;
    const worker = new Worker("/hanami-reading.js");
    const failed = () => {
      setState({ for: cues, failed: true, data: new Map() });
      worker.terminate();
    };
    worker.onerror = failed;
    worker.onmessage = ({ data }) => {
      if (!data.tokens) return failed();
      const entries = new Map(cues.map((cue, i) => [cue.id, rubyParts(cue.ja, data.tokens[i], cue.readings)]));
      setState({ for: cues, data: entries });
      worker.terminate();
    };
    worker.postMessage(cues.map((c) => c.ja));
    return () => worker.terminate();
  }, [enabled, cues, state]);
  const match = state?.for === cues;
  return {
    readings: enabled && match ? state.data : undefined,
    pending: enabled && cues.length > 0 && !match,
    failed: enabled && match && state.failed,
  };
}

export function Japanese({ cue, parts }: { cue: Cue; parts?: Reading[] }) {
  return (
    <span className="ruby-line" lang="ja">
      {parts?.map(([base, reading], i) =>
        reading ? (
          <ruby key={i}>
            {base}
            <rt>{reading}</rt>
          </ruby>
        ) : (
          base
        ),
      ) ?? cue.ja}
    </span>
  );
}
