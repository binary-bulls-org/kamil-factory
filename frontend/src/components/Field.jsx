import { cloneElement, isValidElement, useId } from "react";

/** Label + control + hint/error, wired together for accessibility. */
export default function Field({ label, hint, error, optional, children, className = "" }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })
    : children;
  return (
    <div className={`field ${error ? "field--error" : ""} ${className}`}>
      <label className="field__label" htmlFor={isValidElement(children) ? (children.props.id ?? id) : undefined}>
        {label}
        {optional && <span className="field__optional"> · {optional}</span>}
      </label>
      {control}
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
