import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type Texts = Readonly<Record<string, string>>;
type Flags = Readonly<Record<string, boolean>>;

interface KeptState {
  readonly texts: Texts;
  readonly flags: Flags;
  readonly setTexts: Dispatch<SetStateAction<Texts>>;
  readonly setFlags: Dispatch<SetStateAction<Flags>>;
}

const KeptStateContext = createContext<KeptState | null>(null);

/**
 * Keeps what is half typed or half answered on a page whose parts move when the window crosses 768: a
 * phone turned on its side, a tablet's split view. A part that moves is built again, so its own state
 * would be lost; `useKeptText` and `useKeptFlag` hold theirs here instead.
 *
 *   <KeepState>{isWide ? <DeskPage /> : <PhonePage />}</KeepState>
 */
export function KeepState({ children }: { readonly children: ReactNode }) {
  const [texts, setTexts] = useState<Texts>({});
  const [flags, setFlags] = useState<Flags>({});
  const kept = useMemo(() => ({ texts, flags, setTexts, setFlags }), [texts, flags]);
  return <KeptStateContext value={kept}>{children}</KeptStateContext>;
}

/**
 * Text being typed, kept under `key` by the nearest `KeepState`; plain state where there is none.
 *
 *   const [draft, setDraft] = useKeptText(`comment-${proposalId}`);
 */
export function useKeptText(key: string, initial = ""): readonly [string, (text: string) => void] {
  const kept = use(KeptStateContext);
  const [own, setOwn] = useState(initial);
  const setTexts = kept?.setTexts;
  const setText = useCallback(
    (text: string): void =>
      setTexts ? setTexts((texts) => ({ ...texts, [key]: text })) : setOwn(text),
    [key, setTexts],
  );
  return [kept ? (kept.texts[key] ?? initial) : own, setText];
}

/**
 * A tick or an open question, kept under `key` by the nearest `KeepState`; plain state where there is none.
 *
 *   const [isAsking, setIsAsking] = useKeptFlag(`decline-${proposal.id}`);
 */
export function useKeptFlag(key: string): readonly [boolean, (isOn: boolean) => void] {
  const kept = use(KeptStateContext);
  const [own, setOwn] = useState(false);
  const setFlags = kept?.setFlags;
  const setFlag = useCallback(
    (isOn: boolean): void =>
      setFlags ? setFlags((flags) => ({ ...flags, [key]: isOn })) : setOwn(isOn),
    [key, setFlags],
  );
  return [kept ? (kept.flags[key] ?? false) : own, setFlag];
}
