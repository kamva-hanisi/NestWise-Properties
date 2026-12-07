import { useEffect, useId, useState } from "react";
import Icon from "./Icon.jsx";

export default function PasswordField({ label, hint, value, ...inputProps }) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (value === "") setVisible(false);
  }, [value]);

  return (
    <div className="password-field">
      <label htmlFor={id}><span>{label}</span></label>
      <div className="password-control">
        <input {...inputProps} id={id} type={visible ? "text" : "password"} value={value}
          spellCheck={false} autoCapitalize="none" autoCorrect="off"
          aria-describedby={hint ? `${id}-hint` : undefined} />
        <button type="button" className="password-toggle" aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible((current) => !current)}>
          <Icon name={visible ? "eyeOff" : "eye"} />
        </button>
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
