"use client";

import React, { forwardRef, useEffect, useRef, useState } from "react";

export type PasswordInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
>;

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className = "", ...props }, forwardedRef) {
    const [visible, setVisible] = useState(false);
    const internalRef = useRef<HTMLInputElement | null>(null);

    const setRefs = (node: HTMLInputElement | null) => {
      internalRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    };

    useEffect(() => {
      const inputEl = internalRef.current;
      const form = inputEl?.closest("form");
      const hide = () => setVisible(false);

      form?.addEventListener("submit", hide);
      window.addEventListener("pagehide", hide);

      return () => {
        form?.removeEventListener("submit", hide);
        window.removeEventListener("pagehide", hide);
        setVisible(false);
      };
    }, []);

    return (
      <div className="relative flex items-center">
        <input
          ref={setRefs}
          {...props}
          type={visible ? "text" : "password"}
          className={`${className} pr-12`.trim()}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#111]/70 transition-colors hover:text-[#111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12372A]"
        >
          {visible ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
              <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
              <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
              <line x1="2" x2="22" y1="2" y2="22" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    );
  },
);
