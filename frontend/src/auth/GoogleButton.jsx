import { useEffect, useRef, useState } from "react";

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let scriptPromise = null;

export function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Could not load Google Identity Services"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/** Renders Google's official "Sign in with Google" button. */
export default function GoogleButton({ clientId, locale, theme = "outline", onCredential, onError }) {
  const container = useRef(null);
  const callbacks = useRef({ onCredential, onError });
  callbacks.current = { onCredential, onError };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !container.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbacks.current.onCredential?.(response.credential),
          ux_mode: "popup",
        });
        container.current.innerHTML = "";
        window.google.accounts.id.renderButton(container.current, {
          type: "standard",
          theme,
          size: "large",
          shape: "rectangular",
          text: "signin_with",
          logo_alignment: "left",
          locale,
          width: 280,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setFailed(true);
        callbacks.current.onError?.(error);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, locale, theme]);

  if (failed) return null;
  return <div className="google-button" ref={container} data-testid="google-button" />;
}
