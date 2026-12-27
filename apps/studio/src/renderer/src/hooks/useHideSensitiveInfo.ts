import { useLayoutEffect } from "react";

import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { customAlphabet } from "nanoid";

const randomLetter = customAlphabet("abcdefghijklmnopqrstuvwxyz", 1);
const randomDigit = customAlphabet("0123456789", 1);

type SensitiveType = "email" | "name" | "phone" | "url" | "generic";

const hideSensitiveInfoAtom = Atom.make(false);

// nanoid can't be seeded, so cache results to keep them stable across re-renders
const cache = new Map<string, string>();

function scramble(value: string) {
  let masked = cache.get(value);

  if (masked === undefined) {
    masked = value.replace(/[\p{L}\p{N}]/gu, (char) => {
      if (/\p{N}/u.test(char)) return randomDigit();

      const letter = randomLetter();
      return char === char.toLowerCase() ? letter : letter.toUpperCase();
    });
    cache.set(value, masked);
  }

  return masked;
}

/** Scrambles everything except the part matched by `keep` */
function scrambleExcept(value: string, keep: RegExp) {
  const match = keep.exec(value);
  if (!match) return scramble(value);

  const end = match.index + match[0].length;
  return (
    scramble(value.slice(0, match.index)) +
    match[0] +
    scramble(value.slice(end))
  );
}

const TLD = /\.[a-z]{2,}(?=:\d+$|$)/i;
const EXTENSION = /\.[a-z0-9]{1,5}$/i;

function maskUrl(value: string) {
  // HTTP(S): keep the protocol and TLD
  const web = /^(https?:\/\/)([^/?#]*)(.*)$/i.exec(value);
  if (web) {
    const [, protocol = "", host = "", rest = ""] = web;
    return protocol + scrambleExcept(host, TLD) + scramble(rest);
  }

  // Local: keep file://, drive letter or root, and the file extension
  const prefix =
    /^(file:\/\/\/?)?([a-z]:[\\/]|\\\\|~\/|\/)?/i.exec(value)?.[0] ?? "";
  return prefix + scrambleExcept(value.slice(prefix.length), EXTENSION);
}

const maskers: Record<SensitiveType, (value: string) => string> = {
  email: (value) => {
    const [local = "", domain] = value.split("@");
    return domain
      ? `${scramble(local)}@${scrambleExcept(domain, TLD)}`
      : scramble(value);
  },
  name: scramble,
  phone: scramble,
  url: maskUrl,
  generic: scramble,
};

export function useHideSensitiveInfo(hide: boolean) {
  const setHidden = useAtomSet(hideSensitiveInfoAtom);

  useLayoutEffect(() => {
    setHidden(hide);
  }, [hide, setHidden]);
}

export function useSensitiveInfo() {
  const isHidden = useAtomValue(hideSensitiveInfoAtom);

  const mask = (value: string, type: SensitiveType = "generic") =>
    isHidden ? maskers[type](value) : value;

  return { isHidden, mask };
}

// TODO: make it more atomic
