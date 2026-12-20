import { useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { watchScene } from "./watchScene";

export default function useChapterSwitch(chapters) {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = new URLSearchParams(location.search).get("chapter");
  const active = chapters.find((city) => city.slug === slug) ?? chapters[0];
  const [request, setRequest] = useState(null);
  const [slow, setSlow] = useState(false);
  const [outgoing, setOutgoing] = useState(null);
  const [brokenKey, setBrokenKey] = useState(null);
  const broken = brokenKey === location.key;
  const nextImage = useRef(null);

  const target = request?.key === location.key && request.from === active?.slug
    ? chapters.find((city) => city.slug === request.to) : null;
  const pending = !request?.failed && target;
  const previous = outgoing && outgoing.to === active?.slug && chapters.find((city) => city.slug === outgoing.from);

  function select(city) {
    setOutgoing(null);
    setSlow(false);
    setRequest(city === active ? null : { key: location.key, from: active.slug, to: city.slug });
  }

  useLayoutEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 600);
    function reveal() {
      if (!broken && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setOutgoing({ from: request.from, to: request.to });
      }
      setRequest(null);
      const params = new URLSearchParams(location.search);
      params.set("chapter", request.to);
      navigate({ search: params.toString(), hash: location.hash }, { replace: true });
    }

    const stop = watchScene(nextImage.current, reveal, () => setRequest({ ...request, failed: true }));
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [pending, request, navigate, location, broken]);

  // Also release the old frame when an animation is disabled or interrupted.
  useLayoutEffect(() => {
    if (!outgoing) return;
    const timer = setTimeout(() => setOutgoing(null), 550);
    return () => clearTimeout(timer);
  }, [outgoing]);

  return {
    active, nextImage, pending, previous, select,
    notice: (slow || request?.failed) && target,
    failed: request?.failed,
    broken,
    markBroken: () => setBrokenKey(location.key),
    retry: () => setBrokenKey(null),
    finish: () => setOutgoing(null),
  };
}
