import React from "react";

export default function CustomSelect({
  value,
  onChange,
  children,
  className = "",
  ...props
}) {
  return (
    <select
      value={value}
      onChange={onChange}
      className={className}
      {...props}
    >
      {children}
    </select>
  );
}
