import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// Password field with a show/hide (eye) button.
export default function PasswordInput({ id, invalid, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="input-wrap">
      <input
        id={id}
        className="input"
        type={visible ? "text" : "password"}
        aria-invalid={invalid ? "true" : undefined}
        {...props}
      />
      <button
        type="button"
        className="icon-btn"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  );
}
