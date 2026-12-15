// The ad: the try-it donut from aryanmoradi.com/work/tinyfix running all five skills, with sound.
// One component serves 9:16 (social) and 16:9 (site, README); the layout follows the composition's size.
import React from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Html5Audio,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ease, pulse } from "./ui";

// The website's light "paper and ink" palette (src/styles/global.css there).
const P = {
  bg: "#f3efe7",
  surface: "#ebe5da",
  panel: "#e2dacb",
  line: "rgba(28,26,23,0.14)",
  line2: "rgba(28,26,23,0.28)",
  text: "#1c1a17",
  muted: "#57524a",
  faint: "#6f695f",
  pen: "#c3361c",
  penText: "#b0301a",
  select: "rgba(195,54,28,0.14)",
  display: '"Newsreader", Georgia, serif',
  body: '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
  mono: '"Cascadia Mono", Consolas, monospace',
};

const fontsReady = delayRender("Loading Newsreader");
Promise.all(
  [
    new FontFace("Newsreader", `url('${staticFile("newsreader.woff2")}') format('woff2')`, { weight: "400 600" }),
    new FontFace("Newsreader", `url('${staticFile("newsreader-italic.woff2")}') format('woff2')`, {
      weight: "400 600",
      style: "italic",
    }),
  ].map((f) => f.load().then((loaded) => document.fonts.add(loaded))),
).then(() => continueRender(fontsReady));

// ---------------------------------------------------------------------------------------------------------------
// Content: the same samples as the site's try-it section.

type Part = string | { wrong: string; right: string };

const SENTENCE: Part[] = [
  { wrong: "thanks", right: "Thanks" },
  " for ",
  { wrong: "you're", right: "your" },
  " help yesterday, ",
  { wrong: "i", right: "I" },
  " ",
  { wrong: "realy", right: "really" },
  " ",
  { wrong: "apreciate", right: "appreciate" },
  " it. ",
  { wrong: "lets", right: "Let’s" },
  " go ",
  { wrong: "thru", right: "through" },
  " the draft on ",
  { wrong: "monday", right: "Monday" },
  "?",
];

interface Skill {
  name: string;
  tagline: string;
  head: string;
  done: string;
  /** Frame the skill's scene starts; its click lands on a beat, CLICK_AFTER frames later. */
  start: number;
  before?: string;
  after?: string;
  rtl?: boolean;
}

const BEAT = 15;
const HOOK_END = 75;
const FIX_CLICK = 180;
const CLICK_AFTER = 3 * BEAT;
const SKILL_FRAMES = 7 * BEAT;

const SKILLS: Skill[] = [
  { name: "Fix", tagline: "Typos and grammar, fixed in place.", head: "To: Lucia · Re: the draft", done: "Text changed", start: HOOK_END },
  {
    name: "Translate",
    tagline: "Into the language you pick.",
    head: "To: Jonas · Translate to German",
    done: "Translated",
    start: 255,
    before: "Thanks for your help yesterday. Can we go through the draft on Monday?",
    after: "Danke für deine Hilfe gestern. Können wir den Entwurf am Montag durchgehen?",
  },
  {
    name: "Rewrite",
    tagline: "Same meaning, clearer words.",
    head: "Chat · #design-team",
    done: "Rewritten",
    start: 255 + SKILL_FRAMES,
    before: "hey can u send me the report asap, i need it for the meeting",
    after: "Could you send me the report when you get a moment? I need it for the meeting.",
  },
  {
    name: "Improve prompt",
    tagline: "A vague ask becomes a clear prompt.",
    head: "AI chat · New prompt",
    done: "Prompt improved",
    start: 255 + 2 * SKILL_FRAMES,
    before: "make a login page",
    after:
      "Build a login page with email and password fields. Check both before sending, show a loading state while signing in, and explain errors in plain words.",
  },
  {
    name: "Swap EN ⇄ FA",
    tagline: "Typed on the wrong layout? No AI needed.",
    head: "Messages · Sara · English layout",
    done: "Converted, no AI",
    start: 255 + 3 * SKILL_FRAMES,
    before: "sghl o,fd",
    after: "سلام خوبی",
    rtl: true,
  },
];

const clickOf = (i: number) => (i === 0 ? FIX_CLICK : SKILLS[i].start + CLICK_AFTER);
const OWN_START = SKILLS[4].start + SKILL_FRAMES;
const OWN_FRAMES = 17 * BEAT;

/** The last scene: the viewer writes a skill, it joins the donut as number 6, and its own shortcut runs it. */
const OWN = {
  start: OWN_START,
  name: "Make it polite",
  prompt: "Make this polite and warm. Keep it short.",
  typeName: [OWN_START + 15, OWN_START + 33] as const,
  typePrompt: [OWN_START + 39, OWN_START + 99] as const,
  record: OWN_START + 120,
  grow: OWN_START + 135,
  sample: OWN_START + 165,
  press: OWN_START + 195,
};

const OWN_SAMPLE: Skill = {
  name: OWN.name,
  tagline: "",
  head: "Chat · Mehdi",
  done: "Text changed",
  start: OWN.sample,
  before: "i told u already, the file is in the drive",
  after: "As I mentioned, the file is in the drive. Let me know if you can’t find it.",
};

const END_START = OWN_START + OWN_FRAMES;
const END_FRAMES = 105;
export const AD_FRAMES = END_START + END_FRAMES;

const KEYS_PRESS = 120;
const DONUT_OPEN = 128;
const DRAG = { from: 90, to: 110 };

/** Index of the skill on screen at `frame` (Fix during the hook too). */
const skillAt = (frame: number) => {
  let current = 0;
  SKILLS.forEach((s, i) => {
    if (frame >= s.start) current = i;
  });
  return current;
};

// ---------------------------------------------------------------------------------------------------------------
// Layout: everything in px of the composition, picked by orientation.

const useLayout = () => {
  const { width, height } = useVideoConfig();
  const tall = height > width;
  return tall
    ? {
        tall,
        pad: 90,
        labelTop: 140,
        stepSize: 30,
        nameSize: 112,
        taglineSize: 40,
        fieldTop: 420,
        fieldWidth: 900,
        textSize: 44,
        headSize: 26,
        donut: { x: 540, y: 1335, size: 540 },
        cursor: 56,
      }
    : {
        tall,
        pad: 64,
        labelTop: 46,
        stepSize: 16,
        nameSize: 54,
        taglineSize: 21,
        fieldTop: 196,
        fieldWidth: 700,
        textSize: 24,
        headSize: 15,
        donut: { x: 1035, y: 390, size: 400 },
        cursor: 28,
      };
};

// ---------------------------------------------------------------------------------------------------------------
// Donut geometry, as on the site: a 264 px box, sectors clockwise from the top.

const SIZE = 264;
const OUTER = 130;
const INNER = 58;
const GAP = 2.5;

const polar = (radius: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [SIZE / 2 + radius * Math.cos(a), SIZE / 2 + radius * Math.sin(a)];
};

const sectorPath = (from: number, to: number) => {
  const [ox1, oy1] = polar(OUTER, from);
  const [ox2, oy2] = polar(OUTER, to);
  const [ix2, iy2] = polar(INNER, to);
  const [ix1, iy1] = polar(INNER, from);
  return `M ${ox1} ${oy1} A ${OUTER} ${OUTER} 0 0 1 ${ox2} ${oy2} L ${ix2} ${iy2} A ${INNER} ${INNER} 0 0 0 ${ix1} ${iy1} Z`;
};

const NAMES = [...SKILLS.map((skill) => skill.name), OWN.name];

/** The ring with the first `count` skills: one sector each, clockwise from the top. */
const segmentsFor = (count: number) => {
  const step = 360 / count;
  return NAMES.slice(0, count).map((name, i) => {
    const mid = -90 + i * step;
    const [x, y] = polar((OUTER + INNER) / 2, mid);
    return { name, d: sectorPath(mid - step / 2 + GAP / 2, mid + step / 2 - GAP / 2), x, y };
  });
};

const SEGMENTS = segmentsFor(SKILLS.length);
const SEGMENTS_OWN = segmentsFor(NAMES.length);

/** Where the mouse clicks a segment, in composition px: just below and right of its label, so the label stays readable. */
const segmentPoint = (i: number, donut: { x: number; y: number; size: number }) => {
  const k = donut.size / SIZE;
  return { x: donut.x + (SEGMENTS[i].x + 20 - SIZE / 2) * k, y: donut.y + (SEGMENTS[i].y + 14 - SIZE / 2) * k };
};

// ---------------------------------------------------------------------------------------------------------------
// Pieces.

const SkillLabel: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const i = skillAt(frame);
  const own = frame >= OWN.start;
  const from = own ? OWN.start : SKILLS[i].start;
  const label = own
    ? { step: "YOUR OWN SKILL", name: "Write your own", tagline: "Your prompt, in the donut or on a shortcut." }
    : { step: `SKILL ${i + 1} / ${SKILLS.length}`, name: SKILLS[i].name, tagline: SKILLS[i].tagline };
  const t = ease(frame, from, from + 12);
  const out = 1 - ease(frame, END_START - 8, END_START);
  return (
    <div style={{ position: "absolute", top: L.labelTop, left: L.pad, right: L.pad, opacity: t * out }}>
      <div style={{ fontFamily: P.mono, fontSize: L.stepSize, color: P.penText, letterSpacing: 1, marginBottom: L.tall ? 20 : 10 }}>
        {label.step}
      </div>
      <div
        style={{
          fontFamily: P.display,
          fontSize: L.nameSize,
          fontWeight: 400,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
          translate: `${(1 - t) * 24}px 0px`,
        }}
      >
        {label.name.includes("⇄") ? <SwapName /> : label.name}
      </div>
      <div style={{ fontSize: L.taglineSize, color: P.muted, marginTop: L.tall ? 20 : 10 }}>{label.tagline}</div>
    </div>
  );
};

/** "Swap EN ⇄ FA" with the arrow in the body font: the display font has no arrows. */
const SwapName: React.FC = () => (
  <>
    Swap EN <span style={{ fontFamily: P.body, fontSize: "0.8em" }}>⇄</span> FA
  </>
);

const FixText: React.FC<{ select: number; done: number }> = ({ select, done }) => {
  const frame = useCurrentFrame();
  let fix = 0;
  const n = SENTENCE.length;
  return (
    <>
      {SENTENCE.map((part, i) => {
        const selected = select > 0 && i / n < select && frame < done;
        const bg = selected ? P.select : "transparent";
        if (typeof part === "string") {
          return (
            <span key={i} style={{ background: bg }}>
              {part}
            </span>
          );
        }
        const at = done + fix++ * 2;
        const struck = frame >= at;
        const ink = ease(frame, at + 4, at + 16);
        return (
          <span key={i} style={{ background: bg }}>
            <span
              style={{
                textDecorationLine: "line-through",
                textDecorationThickness: 3,
                textDecorationColor: struck ? P.pen : "transparent",
                color: struck ? P.faint : P.text,
              }}
            >
              {part.wrong}
            </span>
            {ink > 0 && (
              <span
                style={{
                  marginLeft: "0.3em",
                  fontFamily: P.display,
                  fontStyle: "italic",
                  fontSize: "1.1em",
                  color: P.penText,
                  opacity: ink,
                }}
              >
                {part.right}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
};

const WholeText: React.FC<{ skill: Skill; select: number; done: number }> = ({ skill, select, done }) => {
  const frame = useCurrentFrame();
  const struck = frame >= done;
  const ink = ease(frame, done + 4, done + 18);
  const reveal = interpolate(select, [0, 1], [0, 100]);
  return (
    <>
      <span
        style={{
          background: struck
            ? "transparent"
            : `linear-gradient(90deg, ${P.select} ${reveal}%, transparent ${reveal}%)`,
          textDecorationLine: "line-through",
          textDecorationThickness: 3,
          textDecorationColor: struck ? P.pen : "transparent",
          color: struck ? P.faint : P.text,
        }}
      >
        {skill.before}
      </span>
      {ink > 0 && (
        <div
          dir={skill.rtl ? "rtl" : undefined}
          lang={skill.rtl ? "fa" : undefined}
          style={{
            width: "fit-content",
            marginTop: "0.5em",
            lineHeight: 1.55,
            opacity: ink,
            translate: `0px ${(1 - ink) * 10}px`,
            color: P.penText,
            ...(skill.rtl
              ? { fontFamily: P.body, fontSize: "1.3em", fontWeight: 600 }
              : { fontFamily: P.display, fontStyle: "italic", fontSize: "1.1em" }),
          }}
        >
          {skill.after}
        </div>
      )}
    </>
  );
};

const Toast: React.FC<{ text: string; at: number; size: number }> = ({ text, at, size }) => {
  const frame = useCurrentFrame();
  const t = ease(frame, at, at + 10);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size * 0.6,
        marginTop: size * 0.9,
        padding: `${size * 0.35}px ${size * 0.5}px ${size * 0.35}px ${size * 0.7}px`,
        border: `1.5px solid ${P.line2}`,
        borderRadius: 6,
        fontSize: size,
        opacity: t,
        translate: `0px ${(1 - t) * 10}px`,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 24 24">
        <path d="M4 12.5l5 5L20 6.5" fill="none" stroke={P.penText} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{text}</span>
      <span
        style={{
          fontWeight: 600,
          textDecoration: "underline",
          textDecorationColor: P.pen,
          textUnderlineOffset: "0.22em",
          padding: `0 ${size * 0.3}px`,
        }}
      >
        Undo
      </span>
    </div>
  );
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** The message box the skills work on: a title line, the text, and the toast once a skill has run. */
const FieldFrame: React.FC<{ head: string; fade: number; toast?: React.ReactNode; children: React.ReactNode }> = ({
  head,
  fade,
  toast,
  children,
}) => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const appear = ease(frame, HOOK_END, HOOK_END + 14);
  const out = 1 - ease(frame, END_START - 8, END_START);
  return (
    <div
      style={{
        position: "absolute",
        top: L.fieldTop,
        left: L.pad,
        width: L.fieldWidth,
        opacity: appear * out,
        translate: `0px ${(1 - appear) * 30}px`,
      }}
    >
      <div
        style={{
          padding: L.tall ? "30px 40px 38px" : "18px 24px 22px",
          border: `1.5px solid ${P.line2}`,
          background: P.surface,
        }}
      >
        <div
          style={{
            fontFamily: P.mono,
            fontSize: L.headSize,
            color: P.muted,
            paddingBottom: L.tall ? 16 : 10,
            marginBottom: L.tall ? 22 : 14,
            borderBottom: `1.5px solid ${P.line}`,
            opacity: fade,
          }}
        >
          {head}
        </div>
        <div style={{ fontSize: L.textSize, lineHeight: 1.75, opacity: fade }}>{children}</div>
      </div>
      {toast}
    </div>
  );
};

const Field: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  if (frame >= OWN.start) return <OwnField />;
  const i = skillAt(frame);
  const skill = SKILLS[i];
  const done = clickOf(i) + 3;
  const fade = i === 0 ? 1 : ease(frame, skill.start, skill.start + 10);
  const select =
    i === 0 ? interpolate(frame, [DRAG.from, DRAG.to], [0, 1], clamp) : ease(frame, skill.start + 4, skill.start + 16);
  return (
    <FieldFrame
      head={skill.head}
      fade={fade}
      toast={frame >= done && <Toast text={skill.done} at={done + 2} size={L.tall ? 28 : 16} />}
    >
      {i === 0 ? <FixText select={select} done={done} /> : <WholeText skill={skill} select={select} done={done} />}
    </FieldFrame>
  );
};

/** The first characters of `text`, as if typed between two frames. */
const typed = (text: string, [from, to]: readonly [number, number], frame: number) =>
  text.slice(0, Math.round(interpolate(frame, [from, to], [0, text.length], clamp)));

const TypingCaret: React.FC<{ on: boolean }> = ({ on }) => {
  const frame = useCurrentFrame();
  if (!on || Math.floor(frame / 8) % 2 === 1) return null;
  return (
    <span
      style={{ display: "inline-block", width: 3, height: "1em", background: P.pen, verticalAlign: "-0.15em", marginLeft: 3 }}
    />
  );
};

const EditorRow: React.FC<{ label: string; first?: boolean; children: React.ReactNode }> = ({ label, first, children }) => {
  const L = useLayout();
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `${L.tall ? 170 : 96}px minmax(0, 1fr)`,
        gap: L.tall ? 20 : 12,
        alignItems: "baseline",
        padding: `${first ? 0 : L.tall ? 16 : 9}px 0 ${L.tall ? 16 : 9}px`,
        borderTop: first ? "none" : `1.5px solid ${P.line}`,
        lineHeight: 1.4,
      }}
    >
      <div style={{ fontFamily: P.mono, fontSize: L.headSize, color: P.muted }}>{label}</div>
      <div>{children}</div>
    </div>
  );
};

const Chord: React.FC<{ keys: string[] }> = ({ keys }) => {
  const L = useLayout();
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: L.tall ? 10 : 6, fontFamily: P.mono, fontSize: "0.8em" }}>
      {keys.map((key, i) => (
        <React.Fragment key={key}>
          {i > 0 && <span style={{ color: P.muted }}>+</span>}
          <span style={{ padding: "0.1em 0.45em", border: `1.5px solid ${P.line2}`, borderRadius: 6, background: P.bg }}>{key}</span>
        </React.Fragment>
      ))}
    </span>
  );
};

/** Settings, Skills, Add skill: a name and a prompt typed in, a shortcut recorded; then the new skill at work. */
const OwnField: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  if (frame >= OWN.sample) {
    const done = OWN.press + 3;
    return (
      <FieldFrame
        head={`${OWN_SAMPLE.head} · your own skill`}
        fade={ease(frame, OWN.sample, OWN.sample + 10)}
        toast={frame >= done && <Toast text={OWN_SAMPLE.done} at={done + 2} size={L.tall ? 28 : 16} />}
      >
        <WholeText skill={OWN_SAMPLE} select={ease(frame, OWN.sample + 4, OWN.sample + 16)} done={done} />
      </FieldFrame>
    );
  }
  const fade = ease(frame, OWN.start, OWN.start + 10) * (1 - ease(frame, OWN.sample - 8, OWN.sample));
  const enabled = ease(frame, OWN.grow, OWN.grow + 10);
  return (
    <FieldFrame head="Settings · Skills · Add skill" fade={fade}>
      <div style={{ fontSize: L.textSize * 0.8 }}>
        <EditorRow label="Name" first>
          {typed(OWN.name, OWN.typeName, frame)}
          <TypingCaret on={frame < OWN.typePrompt[0]} />
        </EditorRow>
        <EditorRow label="Prompt">
          {typed(OWN.prompt, OWN.typePrompt, frame)}
          <TypingCaret on={frame >= OWN.typePrompt[0] && frame < OWN.record} />
        </EditorRow>
        <EditorRow label="Shortcut">
          {frame >= OWN.record ? (
            <Chord keys={["Ctrl", "Alt", "P"]} />
          ) : (
            <span style={{ color: P.muted }}>Click, then press a shortcut</span>
          )}
        </EditorRow>
        <EditorRow label="Enabled">
          <span style={{ opacity: enabled, color: P.penText, fontWeight: 600 }}>✓ In the donut as number 6</span>
        </EditorRow>
      </div>
    </FieldFrame>
  );
};

/** A shortcut over the donut's spot: shown before `at`, pressed at `at`, gone at `hideAt`. */
const KeyCaps: React.FC<{ keys: string[]; at: number; hideAt: number }> = ({ keys, at, hideAt }) => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const show = ease(frame, at - 15, at - 5) * (1 - ease(frame, hideAt - 2, hideAt + 4));
  const press = pulse(frame, at, at + 2, at + 8, at + 11);
  if (show <= 0) return null;
  const k = L.tall ? 1.5 : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: L.donut.x,
        top: L.donut.y,
        translate: "-50% -50%",
        display: "flex",
        alignItems: "center",
        gap: 12 * k,
        opacity: show,
        scale: String(0.94 + 0.06 * show),
      }}
    >
      {keys.map((key, i) => (
        <React.Fragment key={key}>
          {i > 0 && <span style={{ fontSize: 26 * k, color: P.muted }}>+</span>}
          <div
            style={{
              minWidth: 64 * k,
              height: 64 * k,
              padding: `0 ${16 * k}px`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: P.mono,
              fontSize: 22 * k,
              background: press > 0.5 ? P.text : P.surface,
              color: press > 0.5 ? P.bg : P.text,
              border: `1.5px solid ${P.line2}`,
              borderRadius: 8 * k,
              boxShadow: press > 0.5 ? "none" : `0 ${4 * k}px 0 ${P.line2}`,
              translate: `0px ${press * 4 * k}px`,
            }}
          >
            {key}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
};

const Donut: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const open = ease(frame, DONUT_OPEN, DONUT_OPEN + 14);
  const out = 1 - ease(frame, END_START - 8, END_START);
  if (open <= 0) return null;
  const i = skillAt(frame);
  const own = frame >= OWN.start;
  const grown = frame >= OWN.grow;
  const segs = grown ? SEGMENTS_OWN : SEGMENTS;
  const pressedIndex = own ? -1 : frame >= clickOf(i) ? i : i > 0 ? i - 1 : -1;
  const hover = !own && frame >= clickOf(i) - 12 && frame < clickOf(i) ? i : -1;
  const added = grown ? SKILLS.length : -1;
  const bump = 1 + 0.06 * pulse(frame, OWN.grow, OWN.grow + 5, OWN.grow + 8, OWN.grow + 16);
  const dim = 1 - 0.92 * pulse(frame, OWN.press - 15, OWN.press - 5, OWN.press + 22, OWN.press + 32);
  const k = L.donut.size / SIZE;
  const hubName = grown ? OWN.name : pressedIndex >= 0 ? SKILLS[pressedIndex].name : "Skills";
  return (
    <div
      style={{
        position: "absolute",
        left: L.donut.x - L.donut.size / 2,
        top: L.donut.y - L.donut.size / 2,
        width: L.donut.size,
        height: L.donut.size,
        opacity: open * out * dim,
        scale: String((0.82 + 0.18 * open) * bump),
        rotate: `${(1 - open) * -20}deg`,
      }}
    >
      <svg width="100%" height="100%" viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ position: "absolute", inset: 0 }}>
        {segs.map((seg, s) => (
          <path
            key={`${segs.length}-${s}`}
            d={seg.d}
            fill={s === pressedIndex ? P.text : s === added ? P.select : s === hover ? P.panel : P.surface}
            stroke={P.line2}
            strokeWidth={1 / k + 0.4}
          />
        ))}
        <circle cx={SIZE / 2} cy={SIZE / 2} r={INNER - 7} fill={P.bg} stroke={P.line2} strokeWidth={1 / k + 0.4} />
      </svg>
      {segs.map((seg, s) => (
        <div
          key={`${segs.length}-${s}`}
          style={{
            position: "absolute",
            left: seg.x * k,
            top: seg.y * k,
            translate: "-50% -50%",
            // Six slices are narrower: wrap the labels so they stay inside their sector.
            width: (segs.length > SKILLS.length ? 62 : 80) * k,
            textAlign: "center",
            fontSize: 12.6 * k,
            fontWeight: 600,
            lineHeight: 1.2,
            color: s === pressedIndex ? P.bg : P.text,
          }}
        >
          <div style={{ fontFamily: P.mono, fontSize: 11 * k, fontWeight: 400, opacity: 0.75 }}>{s + 1}</div>
          {seg.name}
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          translate: "-50% -50%",
          width: (INNER - 7) * 2 * k,
          textAlign: "center",
          fontSize: 12.6 * k,
          fontWeight: 700,
          lineHeight: 1.2,
          padding: `0 ${8 * k}px`,
        }}
      >
        {hubName}
        <div style={{ fontFamily: P.mono, fontSize: 10 * k, fontWeight: 400, color: P.muted, marginTop: 2 * k }}>1–{segs.length}</div>
      </div>
    </div>
  );
};

/** The mouse: drags across the Fix sentence, then visits each segment and clicks on the beat. */
const Cursor: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const fieldLeft = L.pad + (L.tall ? 40 : 24);
  const textTop = L.fieldTop + (L.tall ? 30 + 22 + 16 + L.headSize * 1.3 : 18 + 14 + 10 + L.headSize * 1.3);
  const dragStart = { x: fieldLeft, y: textTop + L.textSize * 0.9 };
  const dragEnd = { x: fieldLeft + L.fieldWidth * (L.tall ? 0.42 : 0.5), y: textTop + L.textSize * (L.tall ? 7.9 : 4.4) };
  const rest = { x: L.donut.x + L.donut.size * 0.62, y: L.donut.y + L.donut.size * 0.42 };

  type Stop = { at: number; x: number; y: number };
  const stops: Stop[] = [
    { at: HOOK_END + 4, ...dragStart },
    { at: DRAG.from, ...dragStart },
    { at: DRAG.to, ...dragEnd },
    { at: DONUT_OPEN + 6, ...rest },
  ];
  SKILLS.forEach((_, i) => {
    const target = segmentPoint(i, L.donut);
    const click = clickOf(i);
    stops.push({ at: click - 30, ...(i === 0 ? rest : segmentPoint(i - 1, L.donut)) });
    stops.push({ at: click - 6, ...target });
  });

  let x = stops[0].x;
  let y = stops[0].y;
  for (let s = 1; s < stops.length; s++) {
    const a = stops[s - 1];
    const b = stops[s];
    if (frame >= a.at) {
      const t = ease(frame, a.at, b.at);
      x = a.x + (b.x - a.x) * t;
      y = a.y + (b.y - a.y) * t;
    }
  }
  const show = ease(frame, HOOK_END + 2, HOOK_END + 10) * (1 - ease(frame, OWN.start - 10, OWN.start - 2));
  const clicks = [DRAG.from, ...SKILLS.map((_, i) => clickOf(i))];
  const down = Math.max(...clicks.map((c) => pulse(frame, c - 1, c, c + 3, c + 6)));
  const ripple = clicks
    .filter((c) => c !== DRAG.from && frame >= c && frame < c + 18)
    .map((c) => (frame - c) / 18)[0];
  if (show <= 0) return null;
  const size = L.cursor;
  return (
    <>
      {ripple !== undefined && (
        <div
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: size * 2.6,
            height: size * 2.6,
            translate: "-50% -50%",
            borderRadius: "50%",
            border: `${size / 12}px solid ${P.pen}`,
            opacity: 1 - ripple,
            scale: String(0.3 + ripple * 0.9),
          }}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: x - size * 0.2,
          top: y - size * 0.1,
          opacity: show,
          scale: String(1 - down * 0.14),
          filter: "drop-shadow(0 3px 4px rgba(28,26,23,0.25))",
        }}
      >
        <path d="M5 2.5v17.2l4.6-4.4 2.9 6.6 3-1.3-2.9-6.5h6.3z" fill={P.text} stroke="white" strokeWidth={1.4} strokeLinejoin="round" />
      </svg>
    </>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const a = ease(frame, 2, 16);
  const b = ease(frame, 16, 30);
  const out = 1 - ease(frame, HOOK_END - 12, HOOK_END - 2);
  const size = L.tall ? 104 : 72;
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        padding: `0 ${L.pad}px`,
        opacity: out,
        fontFamily: P.display,
        fontSize: size,
        lineHeight: 1.05,
        letterSpacing: "-0.03em",
      }}
    >
      <div style={{ fontFamily: P.mono, fontSize: size * 0.24, color: P.penText, marginBottom: size * 0.45, opacity: a, letterSpacing: 2 }}>
        TINYFIX
      </div>
      <div style={{ opacity: a, translate: `0px ${(1 - a) * 20}px` }}>
        Select text {L.tall && <br />}in any app.
      </div>
      <div style={{ opacity: b, translate: `0px ${(1 - b) * 20}px`, fontStyle: "italic", color: P.penText }}>
        Pick a skill. Done.
      </div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const L = useLayout();
  const t = ease(frame, END_START, END_START + 16);
  const u = ease(frame, END_START + 10, END_START + 26);
  const k = L.tall ? 1.55 : 1;
  if (t <= 0) return null;
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        textAlign: "center",
        gap: 18 * k,
        padding: `0 ${L.pad}px`,
        opacity: t,
      }}
    >
      <div style={{ fontFamily: P.display, fontSize: 96 * k, letterSpacing: "-0.035em", lineHeight: 1, translate: `0px ${(1 - t) * 20}px` }}>
        TinyFix
      </div>
      <div style={{ fontFamily: P.display, fontStyle: "italic", fontSize: 34 * k, color: P.penText, lineHeight: 1.2 }}>
        Fix, translate, rewrite. Or write your own.
      </div>
      <div style={{ fontFamily: P.mono, fontSize: 17 * k, color: P.muted, marginTop: 6 * k, opacity: u }}>
        Free · Open source (MIT) · Windows 10/11
      </div>
      <div style={{ marginTop: 22 * k, opacity: u, translate: `0px ${(1 - u) * 14}px` }}>
        <div style={{ fontSize: 18 * k, color: P.muted }}>Try it in your browser</div>
        <div
          style={{
            fontSize: 30 * k,
            fontWeight: 600,
            marginTop: 6 * k,
            textDecoration: "underline",
            textDecorationColor: P.pen,
            textDecorationThickness: 3 * k,
            textUnderlineOffset: "0.25em",
          }}
        >
          aryanmoradi.com/work/tinyfix
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// Sound: a music bed plus an effect on every action, all from scripts/make-sounds.py.

const Sfx: React.FC<{ at: number; src: string; volume?: number }> = ({ at, src, volume = 1 }) => (
  <Sequence from={at} durationInFrames={30} layout="none">
    <Html5Audio src={staticFile(`audio/${src}.wav`)} volume={volume} />
  </Sequence>
);

/** A key sound every third frame while text is typed. */
const typingFrames = ([from, to]: readonly [number, number]) =>
  Array.from({ length: Math.floor((to - from) / 3) + 1 }, (_, n) => from + n * 3);

const Sounds: React.FC = () => {
  const frame = useCurrentFrame();
  const music = interpolate(frame, [0, 10, AD_FRAMES - 30, AD_FRAMES], [0, 0.5, 0.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <>
      <Html5Audio src={staticFile("audio/music.wav")} volume={music} />
      <Sfx at={HOOK_END - 10} src="whoosh" volume={0.7} />
      <Sfx at={DRAG.from} src="click" volume={0.8} />
      {[0, 2, 4].map((d) => (
        <Sfx key={d} at={KEYS_PRESS + d} src="key" />
      ))}
      <Sfx at={DONUT_OPEN} src="pop" />
      {SKILLS.map((s, i) => (
        <React.Fragment key={s.name}>
          {i > 0 && <Sfx at={s.start} src="whoosh" volume={0.35} />}
          <Sfx at={clickOf(i)} src="click" />
          <Sfx at={clickOf(i) + 4} src="chime" volume={0.8} />
        </React.Fragment>
      ))}
      <Sfx at={OWN.start} src="whoosh" volume={0.5} />
      {[...typingFrames(OWN.typeName), ...typingFrames(OWN.typePrompt)].map((f) => (
        <Sfx key={`type-${f}`} at={f} src="key" volume={0.35} />
      ))}
      {[0, 2, 4].map((d) => (
        <Sfx key={`record-${d}`} at={OWN.record + d} src="key" volume={0.8} />
      ))}
      <Sfx at={OWN.grow} src="pop" />
      <Sfx at={OWN.sample} src="whoosh" volume={0.35} />
      {[0, 2, 4].map((d) => (
        <Sfx key={`press-${d}`} at={OWN.press + d} src="key" />
      ))}
      <Sfx at={OWN.press + 4} src="chime" volume={0.8} />
      <Sfx at={END_START - 6} src="whoosh" volume={0.6} />
      <Sfx at={END_START + 10} src="chime" volume={0.6} />
    </>
  );
};

export const Ad: React.FC = () => (
  <AbsoluteFill style={{ background: P.bg, color: P.text, fontFamily: P.body }}>
    <Hook />
    <SkillLabel />
    <Field />
    <KeyCaps keys={["Ctrl", "Alt", "M"]} at={KEYS_PRESS} hideAt={DONUT_OPEN} />
    <KeyCaps keys={["Ctrl", "Alt", "P"]} at={OWN.press} hideAt={OWN.press + 28} />
    <Donut />
    <Cursor />
    <EndCard />
    <Sounds />
  </AbsoluteFill>
);
