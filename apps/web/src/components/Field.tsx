import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

interface FieldShellProps {
  label: string;
  hint?: ReactNode;
  error?: string;
}

type FieldProps = FieldShellProps &
  (
    | ({ as?: "input" } & InputHTMLAttributes<HTMLInputElement>)
    | ({ as: "textarea" } & TextareaHTMLAttributes<HTMLTextAreaElement>)
    | ({ as: "select"; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>)
  );

/** Labelled form control with hint and error text wired via aria-describedby. */
export function Field(props: FieldProps) {
  const { label, hint, error, ...controlProps } = props;
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    className: "tw-field__control",
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
  };

  let control: ReactNode;
  if (controlProps.as === "textarea") {
    const { as: _as, ...rest } = controlProps;
    control = <textarea {...rest} {...common} />;
  } else if (controlProps.as === "select") {
    const { as: _as, children, ...rest } = controlProps;
    control = (
      <select {...rest} {...common}>
        {children}
      </select>
    );
  } else {
    const { as: _as, ...rest } = controlProps;
    control = <input {...rest} {...common} />;
  }

  return (
    <div className="tw-field">
      <label htmlFor={id} className="tw-label">
        {label}
      </label>
      {control}
      {hint && (
        <span id={hintId} className="tw-field__hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="tw-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
