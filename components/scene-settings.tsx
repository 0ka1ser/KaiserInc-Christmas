"use client";

import { useReducer, useRef } from "react";
import {
  getOption,
  OPTIONS,
  resetOptions,
  saveOptions,
  setOption,
  type Field,
  type Value,
} from "@/lib/options";

/** The button in the corner and the dialog with every control of the scene. */
export function SceneSettings() {
  const dialog = useRef<HTMLDialogElement>(null);
  // The values live in the settings the canvas reads, so React only needs to know when to look again.
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  const open = () => {
    refresh();
    dialog.current?.showModal();
  };
  const change = (id: string, value: Value) => {
    setOption(id, value);
    saveOptions();
    refresh();
  };
  const reset = () => {
    resetOptions();
    saveOptions();
    refresh();
  };

  return (
    <>
      <button type="button" className="settings-open" onClick={open}>
        [ configurar ]
      </button>
      <dialog
        ref={dialog}
        className="settings"
        aria-labelledby="settings-title"
        // The content covers the whole dialog, so a click on the dialog itself is outside of it.
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="settings-content">
          <header>
            <h2 id="settings-title">Configurar a cena</h2>
            <button type="button" aria-label="Fechar" onClick={() => dialog.current?.close()}>
              [x]
            </button>
          </header>
          <div className="settings-fields">
            {OPTIONS.map(({ title, fields }) => (
              <fieldset key={title}>
                <legend>{title}</legend>
                {fields.map((field) => (
                  <Control key={field.id} field={field} onChange={change} />
                ))}
              </fieldset>
            ))}
          </div>
          <footer>
            <button type="button" onClick={reset}>
              Restaurar padrão
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}

type ControlProps = { field: Field; onChange: (id: string, value: Value) => void };

function Control({ field, onChange }: ControlProps) {
  const { id, label } = field;
  const value = getOption(id);
  switch (field.kind) {
    case "range":
      return (
        <label className="settings-range">
          <span>{label}</span>
          <output>{Number(value).toLocaleString("pt-BR")}</output>
          <input
            type="range"
            min={field.min}
            max={field.max}
            step={field.step}
            value={Number(value)}
            onChange={(event) => onChange(id, event.target.valueAsNumber)}
          />
        </label>
      );
    case "toggle":
      return (
        <label className="settings-row">
          <span>{label}</span>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(id, event.target.checked)}
          />
        </label>
      );
    case "choice":
      return (
        <label className="settings-row">
          <span>{label}</span>
          <select value={String(value)} onChange={(event) => onChange(id, event.target.value)}>
            {field.choices.map(([choice, name]) => (
              <option key={choice} value={choice}>
                {name}
              </option>
            ))}
          </select>
        </label>
      );
    case "text":
      return (
        <label className="settings-text">
          <span>{label}</span>
          <input
            type="text"
            maxLength={field.maxLength}
            value={String(value)}
            onChange={(event) => onChange(id, event.target.value)}
          />
        </label>
      );
  }
}
