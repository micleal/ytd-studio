import { describe, expect, it } from "@effect/vitest";

import { vttToLrc } from "./lyrics.ts";

describe("lyrics vttToLrc", () => {
  it("converts VTT cues to LRC timestamps and strips markup/entities", () => {
    const vtt = [
      "WEBVTT",
      "",
      "00:00:01.230 --> 00:00:03.000",
      "<c>Hello</c> &amp; <b>world</b>",
      "",
      "00:01:05.999 --> 00:01:08.000",
      "Line&nbsp;two",
    ].join("\n");

    expect(vttToLrc(vtt)).toBe("[00:01.23] Hello & world\n[01:05.99] Line two");
  });

  it("deduplicates consecutive identical lines", () => {
    const vtt = [
      "WEBVTT",
      "",
      "00:00:01.000 --> 00:00:02.000",
      "Same line",
      "",
      "00:00:02.000 --> 00:00:03.000",
      "Same line",
      "",
      "00:00:03.000 --> 00:00:04.000",
      "Next line",
    ].join("\n");

    expect(vttToLrc(vtt)).toBe("[00:01.00] Same line\n[00:03.00] Next line");
  });

  it("handles hour-long timestamps by rolling hours into total minutes", () => {
    const vtt = [
      "WEBVTT",
      "",
      "01:02:03.450 --> 01:02:05.000",
      "One hour in",
    ].join("\n");

    expect(vttToLrc(vtt)).toBe("[62:03.45] One hour in");
  });
});
