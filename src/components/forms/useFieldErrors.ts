"use client";

import { useId, useRef, useState } from "react";

/**
 * Gère une erreur de formulaire reliée à un champ : message `role="alert"`,
 * `aria-invalid` + `aria-describedby` sur le champ fautif et focus dessus.
 * Sans clé de champ, l'erreur est générale (message seul, sans focus).
 */
export function useFieldErrors() {
  const errorId = useId();
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  function fail(message: string, fieldKey = "") {
    setError(message);
    setInvalidField(fieldKey);
    if (fieldKey) {
      fieldRefs.current[fieldKey]?.focus();
    }
  }

  function clearError() {
    setError("");
    setInvalidField("");
  }

  function fieldProps(key: string) {
    const isInvalid = invalidField === key;

    return {
      ref: (element: HTMLElement | null) => {
        fieldRefs.current[key] = element;
      },
      "aria-invalid": isInvalid ? (true as const) : undefined,
      "aria-describedby": isInvalid ? errorId : undefined,
    };
  }

  return { error, errorId, fail, clearError, fieldProps };
}
