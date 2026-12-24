import { BLOCKS, setTheme, THEME, type Theme } from "./settings";

export type Value = number | boolean | string;

/** What has to be drawn again after a change. Without it, the scene reads the value every frame. */
type Redraw = "tree" | "message";

export type Field = { id: string; label: string; redraw?: Redraw } & (
  | { kind: "range"; min: number; max: number; step: number }
  | { kind: "toggle" }
  | { kind: "choice"; choices: [value: string, label: string][] }
  | { kind: "text"; maxLength: number }
);

const range = (
  id: string,
  label: string,
  min: number,
  max: number,
  step: number,
  redraw?: Redraw,
): Field => ({ kind: "range", id, label, min, max, step, redraw });

const toggle = (id: string, label: string, redraw?: Redraw): Field => ({
  kind: "toggle",
  id,
  label,
  redraw,
});

const choice = (
  id: string,
  label: string,
  choices: [string, string][],
  redraw?: Redraw,
): Field => ({ kind: "choice", id, label, choices, redraw });

/**
 * The controls of the settings dialog. An id is the block and the line in motion.ts. A third part is
 * a name that can be in or out of a list.
 */
export const OPTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Tema",
    fields: [
      choice("THEME", "Cores", [["kaiserinc", "KaiserInc"], ["christmas", "Natal"]], "tree"),
    ],
  },
  {
    title: "Frase",
    fields: [
      { kind: "text", id: "MESSAGE.text", label: "Texto", maxLength: 80, redraw: "message" },
      choice(
        "MESSAGE.chars",
        "Caracteres",
        [
          ["@%#*+=:", "Símbolos @%#"],
          ["10", "Binário 10"],
          ["*+.", "Estrelas *+."],
          ["", "A própria letra"],
        ],
        "message",
      ),
    ],
  },
  {
    title: "Neve e vento",
    fields: [
      range("SNOW.fall", "Velocidade da neve", 0.2, 4, 0.05),
      range("SNOW.trail", "Cauda dos flocos", 0, 14, 1),
      range("SNOW.drift", "Força do vento na neve", 0, 4, 0.1),
      range("BREEZE.speed", "Mudança do vento", 0, 5, 0.1),
    ],
  },
  {
    title: "Árvore",
    fields: [
      range("TREE.rustle", "Movimento das folhas", 0, 40, 1, "tree"),
      range("TREE.breezeSway", "Balanço da árvore", 0, 60, 1, "tree"),
      range("TREE.brushStrength", "Força do mouse", 0, 20, 0.5),
      range("STAR.size", "Estrela", 0, 1.6, 0.05, "tree"),
      range("WREATH.size", "Guirlanda e laço", 0, 1.3, 0.05, "tree"),
      range("RIBBON_WRAP.turns", "Voltas da fita", 0, 6, 1, "tree"),
    ],
  },
  {
    title: "Luzes",
    fields: [
      choice(
        "LIGHTS.palette",
        "Cor",
        [
          ["theme", "Do tema"],
          ["multicolor", "Colorida"],
          ["white", "Branca"],
          ["warm", "Amarelada"],
          ["purple", "Roxa"],
          ["red", "Vermelha"],
          ["green", "Verde"],
        ],
        "tree",
      ),
      range("LIGHTS.size", "Tamanho", 0.3, 1, 0.05, "tree"),
      range("LIGHTS.max", "Brilho", 0.4, 2, 0.05),
      range("LIGHTS.period", "Segundos por oscilação", 0.5, 8, 0.5),
      range("LIGHTS.turns", "Voltas do fio", 2, 10, 1, "tree"),
    ],
  },
  {
    title: "Bolas",
    fields: [
      range("BALLS.count", "Quantidade", 0, 40, 1, "tree"),
      range("BALLS.size", "Tamanho", 0.5, 1.4, 0.05, "tree"),
    ],
  },
  {
    title: "Pingentes",
    fields: [
      range("CHARMS.size", "Tamanho", 0.6, 1.3, 0.05, "tree"),
      range("CHARMS.cans", "Latas", 0, 4, 1, "tree"),
      range("CHARMS.controllers", "Controles", 0, 3, 1, "tree"),
      range("CHARMS.dice", "Dados", 0, 4, 1, "tree"),
      range("CHARMS.logos", "Logo KaiserInc", 0, 2, 1, "tree"),
      toggle("CHARMS.games.frostWyrm", "Dragão de gelo", "tree"),
      toggle("CHARMS.games.eldenRing", "Elden Ring", "tree"),
      toggle("CHARMS.games.theLastOfUs", "The Last of Us", "tree"),
      toggle("CHARMS.games.residentEvil", "Resident Evil", "tree"),
      toggle("CHARMS.games.lucario", "Lucario", "tree"),
      toggle("CHARMS.games.charizard", "Charizard", "tree"),
      toggle("CHARMS.games.rayquaza", "Rayquaza", "tree"),
    ],
  },
  {
    title: "Presentes e chão",
    fields: [
      range("GIFTS.count", "Presentes", 0, 6, 1, "tree"),
      range("GIFTS.size", "Tamanho dos presentes", 0.7, 1.3, 0.05, "tree"),
      range("FLOOR.rug", "Tapete", 0, 1.5, 0.05, "tree"),
      toggle("FLOOR.planks", "Piso de madeira", "tree"),
    ],
  },
  {
    title: "Lareira",
    fields: [
      choice(
        "FIREPLACE.side",
        "Lado",
        [["left", "Esquerda"], ["right", "Direita"], ["none", "Sem lareira"]],
        "tree",
      ),
      toggle("FIREPLACE.lit", "Fogo aceso"),
      range("FIREPLACE.size", "Tamanho", 0.7, 1.2, 0.05, "tree"),
    ],
  },
];

const FIELDS = new Map(OPTIONS.flatMap(({ fields }) => fields).map((field) => [field.id, field]));

export function getOption(id: string): Value {
  const [block, line, name] = id.split(".");
  if (block === "THEME") return THEME;
  const value = BLOCKS[block][line];
  return name ? (value as string[]).includes(name) : (value as Value);
}

function write(id: string, value: Value): void {
  const [block, line, name] = id.split(".");
  if (block === "THEME") return setTheme(value as Theme);
  if (!name) {
    BLOCKS[block][line] = value;
    return;
  }
  const others = (BLOCKS[block][line] as string[]).filter((other) => other !== name);
  BLOCKS[block][line] = value ? [...others, name] : others;
}

export function isValid(field: Field, value: unknown): value is Value {
  switch (field.kind) {
    case "range":
      return typeof value === "number" && value >= field.min && value <= field.max;
    case "toggle":
      return typeof value === "boolean";
    case "choice":
      return field.choices.some(([known]) => known === value);
    case "text":
      return typeof value === "string" && value.length <= field.maxLength;
  }
}

/** What motion.ts says, before any change on the page. */
const original = new Map([...FIELDS.keys()].map((id) => [id, getOption(id)]));
/** The list whole, because putting names back one by one would change their order. */
const originalGames = BLOCKS.CHARMS.games;

type Listener = (field: Field) => void;
const listeners = new Set<Listener>();

/** Calls back after each change. Returns how to stop. */
export function onOptionChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function put(field: Field, value: Value): void {
  if (getOption(field.id) === value) return;
  write(field.id, value);
  for (const listener of listeners) listener(field);
}

export function setOption(id: string, value: Value): void {
  const field = FIELDS.get(id);
  if (field && isValid(field, value)) put(field, value);
}

export function changedOptions(): Record<string, Value> {
  const changed = [...original].filter(([id, value]) => getOption(id) !== value);
  return Object.fromEntries(changed.map(([id]) => [id, getOption(id)]));
}

export function resetOptions(): void {
  // Straight back, because motion.ts may hold values the controls do not reach.
  for (const [id, value] of original) put(FIELDS.get(id)!, value);
  BLOCKS.CHARMS.games = originalGames;
}

/** Applies what changedOptions() gave earlier. Anything unknown or out of range is left out. */
export function applySaved(json: string | null): void {
  try {
    const saved: unknown = JSON.parse(json ?? "{}");
    for (const [id, value] of Object.entries(saved ?? {})) setOption(id, value as Value);
  } catch {
    // Not something this page wrote. Keep motion.ts.
  }
}

const STORAGE_KEY = "kaiserinc-natal:options";

/** Browsers can block storage. The page then works with motion.ts alone. */
export function loadOptions(): void {
  try {
    applySaved(localStorage.getItem(STORAGE_KEY));
  } catch {}
}

export function saveOptions(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changedOptions()));
  } catch {}
}
