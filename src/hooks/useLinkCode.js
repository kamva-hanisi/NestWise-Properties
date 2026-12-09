import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const readCode = (hash) => new URLSearchParams(hash.slice(1)).get("code") || "";

export function useLinkCode(enabled) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const [code, setCode] = useState(() => enabled ? readCode(hash) : "");

  useEffect(() => {
    if (!enabled || !hash) return;
    setCode(readCode(hash));
    navigate(pathname + search, { replace: true });
  }, [enabled, hash, pathname, search, navigate]);

  return code;
}
