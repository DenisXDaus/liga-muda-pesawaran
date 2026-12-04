import {
  cloneElement,
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type ReactElement,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "./utils";

const controlClass = "w-full rounded-control border border-input bg-card text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/75 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70";

export const Label = forwardRef<HTMLLabelElement, LabelHTMLAttributes<HTMLLabelElement>>(
  function Label({ className, ...props }, ref) {
    return <label {...props} ref={ref} className={cn("text-sm font-semibold text-foreground", className)} />;
  },
);

export type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, ...props },
  ref,
) {
  return (
    <input
      {...props}
      aria-invalid={invalid ?? props["aria-invalid"]}
      className={cn(controlClass, "min-h-11 px-3.5 py-2.5", invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20", className)}
      ref={ref}
    />
  );
});

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean };

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { children, className, invalid, ...props },
  ref,
) {
  return (
    <span className="relative block">
      <select
        {...props}
        aria-invalid={invalid ?? props["aria-invalid"]}
        className={cn(controlClass, "min-h-11 appearance-none px-3.5 py-2.5 pr-10", invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20", className)}
        ref={ref}
      >
        {children}
      </select>
      <svg aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" fill="none" viewBox="0 0 20 20">
        <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
      </svg>
    </span>
  );
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, ...props },
  ref,
) {
  return (
    <textarea
      {...props}
      aria-invalid={invalid ?? props["aria-invalid"]}
      className={cn(controlClass, "min-h-28 resize-y px-3.5 py-3 leading-6", invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20", className)}
      ref={ref}
    />
  );
});

type FieldControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

export function FormField({
  children,
  error,
  hint,
  id,
  label,
  required = false,
}: {
  children: ReactElement<FieldControlProps>;
  error?: string;
  hint?: string;
  id: string;
  label: string;
  required?: boolean;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [children.props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ") || undefined;
  const control = cloneElement(children, {
    id: children.props.id ?? id,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : children.props["aria-invalid"],
  });

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>
        {label}{required && <><span aria-hidden="true" className="ml-1 text-destructive">*</span><span className="sr-only"> (wajib diisi)</span></>}
      </Label>
      {control}
      {hint && <p className="text-xs leading-5 text-muted-foreground" id={hintId}>{hint}</p>}
      {error && <p className="text-xs leading-5 text-destructive" id={errorId}>{error}</p>}
    </div>
  );
}
